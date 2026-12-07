import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ingest } from '../src/ingest/ingest.ts';
import { plainKeyFigures, plainViewings, VARIANTS, verify } from '../tools/verify.ts';
import {
  type BackupTables,
  backupDocument,
  channel,
  gzipJson,
  observation,
  video,
  watch,
} from './fixtures/backup.ts';

/** Every edge case at once: changes of time, UTC midnight, openings, bars, positions, gone videos, the cap. */
function richTables(): BackupTables {
  return {
    channels: [channel(1), channel(2), channel(3)],
    videos: [
      video(1, 1),
      video(2, 1, { durationS: 5 * 3600 }),
      video(3, 2, { durationS: 1234 }),
      video(4, null),
      video(5, 3, { durationS: 90 }),
    ],
    watchEvents: [
      watch(1, '2023-03-26T00:30:00.000Z'),
      watch(1, '2023-03-26T01:30:00.000Z', 'watch_tracker'),
      watch(1, '2024-10-27T00:30:00.000Z'),
      watch(1, '2024-10-27'),
      watch(2, '2024-12-31T23:30:00.000Z'),
      watch(2, '2025-07-01T22:30:00.000Z'),
      watch(2, '2025-07-01'),
      watch(3, '2025-01-05'),
      watch(3, '2025-02-05T10:00:00.000Z', 'watch_tracker'),
      watch(4, '2023-05-05T10:00:00.000Z'),
      watch(5, '2025-03-03T10:00:00.000Z'),
      watch(5, '2025-03-04T10:00:00.000Z'),
    ],
    progressObservations: [
      observation(1, '2024-10-27T12:00:00.000Z', 40, { confirmedAt: '2024-11-02T12:00:00.000Z' }),
      observation(2, '2025-07-02T08:00:00.000Z', 10),
      observation(3, '2025-02-05T10:05:00.000Z', null, {
        source: 'watch_tracker',
        positionS: 411,
        durationS: null,
      }),
      observation(3, '2025-01-06T10:00:00.000Z', 90),
      observation(4, '2023-05-06T10:00:00.000Z', null, { source: 'watch_tracker', positionS: 30 }),
      observation(5, '2025-03-03T09:00:00.000Z', null),
      observation(5, '2025-03-04T11:00:00.000Z', 100, { confirmedAt: '2025-03-05T11:00:00.000Z' }),
    ],
  };
}

async function datasetText(tables: BackupTables): Promise<{ raw: unknown; text: string }> {
  const root = mkdtempSync(join(tmpdir(), 'yohida-verify-'));
  mkdirSync(join(root, 'backups'));
  const document = backupDocument(tables);
  writeFileSync(join(root, 'backups', 'x.yth-backup.json.gz'), gzipJson(document));
  const datasetPath = join(root, 'data', 'dataset.json');
  await ingest({ backupFolder: join(root, 'backups'), datasetPath, builder: 'c'.repeat(64) });
  return { raw: JSON.parse(JSON.stringify(document)), text: readFileSync(datasetPath, 'utf8') };
}

describe('independent recomputation (npm run verify)', () => {
  it('checks both methods, both "without bar" rules, and gone videos left out', () => {
    expect(VARIANTS.map(({ method, noBar, includeGone }) => `${method}/${noBar}/${includeGone}`)).toEqual([
      'duration/full/true',
      'duration/none/true',
      'bar/full/true',
      'bar/none/true',
      'duration/full/false',
    ]);
  });

  it('finds no gap on a backup full of edge cases', async () => {
    const { raw, text } = await datasetText(richTables());
    const result = verify(raw, text);
    for (const variant of result.variants) expect(variant.differences).toEqual([]);
    // The bars really differ from "without bar": the comparison is not trivial.
    const bar = result.variants.find((row) => row.variant.method === 'bar' && row.variant.noBar === 'none');
    expect(bar?.query.total.watchedS).toBeGreaterThan(0);
    expect(bar?.query.total.watchedS).toBeLessThan(result.variants[0]?.query.total.watchedS ?? 0);
  });

  it('reports a gap when the dataset disagrees with the backup', async () => {
    const { raw, text } = await datasetText(richTables());
    const dataset = JSON.parse(text) as { viewings: { bar: number | null }[] };
    const withBar = dataset.viewings.find((viewing) => viewing.bar !== null && viewing.bar < 100);
    if (withBar === undefined) throw new Error('fixture without bar');
    withBar.bar = 100;
    const result = verify(raw, JSON.stringify(dataset));
    const barRows = result.variants.filter((row) => row.variant.method === 'bar');
    expect(barRows.every((row) => row.differences.some((line) => line.includes('watchedS')))).toBe(true);
    expect(result.variants[0]?.differences).toEqual([]);
  });

  it('recomputes the key figures by itself', () => {
    const plain = plainViewings(backupDocument(richTables()));
    // Video 1: 26/03/2023 twice (one viewing), 27/10/2024 (exact + day: one viewing).
    expect(
      plain.viewings.filter((viewing) => viewing.videoId === 'vid00000001').map((viewing) => viewing.day),
    ).toEqual(['2023-03-26', '2024-10-27']);
    const { total } = plainKeyFigures(plain, VARIANTS[0] as (typeof VARIANTS)[number]);
    expect(total).toMatchObject({ videos: 5, channels: 3 });
  });
});
