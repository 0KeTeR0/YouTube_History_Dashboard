import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeDataset } from '../src/core/dataset.ts';
import { builderFingerprint } from '../src/ingest/builder.ts';
import { ingest, writeFileAtomic } from '../src/ingest/ingest.ts';
import { ingestReportText } from '../src/ingest/report-text.ts';
import { backupDocument, gzipJson, SECRET_TOKEN, sampleTables } from './fixtures/backup.ts';

const BUILDER = 'a'.repeat(64);

function setup() {
  const root = mkdtempSync(join(tmpdir(), 'yohida-ingest-'));
  const backups = join(root, 'YT-Historian');
  const datasetPath = join(root, 'data', 'dataset.json');
  mkdirSync(backups);
  const write = (name: string, createdAt: string, tables = sampleTables()) =>
    writeFileSync(join(backups, name), gzipJson(backupDocument(tables, { createdAt })));
  return { root, backups, datasetPath, write };
}

async function run(
  context: ReturnType<typeof setup>,
  options: { force?: boolean; builder?: string; backupFile?: string } = {},
) {
  return ingest({
    backupFolder: context.backups,
    datasetPath: context.datasetPath,
    builder: BUILDER,
    now: () => new Date('2026-12-07T21:00:00.000Z'),
    ...options,
  });
}

describe('npm run ingest', () => {
  it('writes a valid dataset from the latest backup, then rewrites nothing while nothing changes', async () => {
    const context = setup();
    context.write('yt-historian-auto-1.yth-backup.json.gz', '2026-12-06T10:00:00.000Z');
    context.write('yt-historian-auto-2.yth-backup.json.gz', '2026-12-07T10:00:00.000Z');

    const first = await run(context);
    expect(first.status).toBe('written');
    const text = readFileSync(context.datasetPath, 'utf8');
    const dataset = decodeDataset(text);
    expect(dataset.sources.backup).toMatchObject({
      file: 'yt-historian-auto-2.yth-backup.json.gz',
      createdAt: '2026-12-07T10:00:00.000Z',
      formatVersion: 2,
    });
    expect(dataset.timeZone).toBe('Europe/Paris');
    expect(dataset.viewings).toHaveLength(5);
    const written = statSync(context.datasetPath).mtimeMs;

    const second = await run(context);
    expect(second.status).toBe('unchanged');
    expect(statSync(context.datasetPath).mtimeMs).toBe(written);
    expect(readFileSync(context.datasetPath, 'utf8')).toBe(text);
    expect(ingestReportText(second, 'data/dataset.json')).toContain('Rien à faire');

    expect((await run(context, { force: true })).status).toBe('written');
    expect((await run(context, { builder: 'b'.repeat(64) })).status).toBe('written');

    // A newer backup: rebuilt from it.
    context.write('yt-historian-auto-3.yth-backup.json.gz', '2026-12-08T10:00:00.000Z');
    const third = await run(context);
    expect(third.status).toBe('written');
    expect(third.sources.backup.file).toBe('yt-historian-auto-3.yth-backup.json.gz');
    expect(readdirSync(join(context.root, 'data'))).toEqual(['dataset.json']);
  });

  it('never copies a removal token nor the settings of YT-Historian, in the dataset or the report', async () => {
    const context = setup();
    context.write('a.yth-backup.json.gz', '2026-12-07T10:00:00.000Z');
    const result = await run(context);
    const text = readFileSync(context.datasetPath, 'utf8');
    const report = ingestReportText(result, 'data/dataset.json');
    for (const output of [text, report]) {
      expect(output).not.toContain(SECRET_TOKEN);
      expect(output).not.toContain('minPercent');
    }
    expect(text).not.toMatch(/token/i);
    expect(report).toContain('Vidéos disparues : 1');
  });

  it('reads the backup given by --backup', async () => {
    const context = setup();
    const file = join(context.root, 'chosen.yth-backup.json.gz');
    writeFileSync(file, gzipJson(backupDocument(sampleTables(), { createdAt: '2020-01-01T00:00:00.000Z' })));
    const result = await run(context, { backupFile: file });
    expect(result.status).toBe('written');
    expect(result.sources.backup.file).toBe('chosen.yth-backup.json.gz');
  });

  it('writes nothing when the latest backup is invalid', async () => {
    const context = setup();
    context.write('old.yth-backup.json.gz', '2026-12-06T10:00:00.000Z');
    await run(context);
    const before = readFileSync(context.datasetPath, 'utf8');
    const broken = backupDocument(sampleTables(), { createdAt: '2026-12-07T10:00:00.000Z' });
    (broken.counts as Record<string, number>).watchEvents = 1;
    writeFileSync(join(context.backups, 'new.yth-backup.json.gz'), gzipJson(broken));
    await expect(run(context)).rejects.toThrow(/sauvegarde invalide, aucun dataset écrit/);
    expect(readFileSync(context.datasetPath, 'utf8')).toBe(before);
    expect(readdirSync(join(context.root, 'data'))).toEqual(['dataset.json']);
  });

  it('refuses an unknown format version with a clear message', async () => {
    const context = setup();
    writeFileSync(
      join(context.backups, 'future.yth-backup.json.gz'),
      gzipJson(backupDocument(sampleTables(), { version: 3 })),
    );
    await expect(run(context)).rejects.toThrow(/YT-Historian a changé son format/);
    expect(existsSync(context.datasetPath)).toBe(false);
  });
});

describe('builderFingerprint', () => {
  it('is a stable SHA-256 of the preparation code', () => {
    const fingerprint = builderFingerprint();
    expect(fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(builderFingerprint()).toBe(fingerprint);
  });
});

describe('writeFileAtomic', () => {
  it('replaces the file and leaves no temporary file', () => {
    const dir = mkdtempSync(join(tmpdir(), 'yohida-write-'));
    const path = join(dir, 'sub', 'file.json');
    writeFileAtomic(path, '1');
    writeFileAtomic(path, '2');
    expect(readFileSync(path, 'utf8')).toBe('2');
    expect(readdirSync(join(dir, 'sub'))).toEqual(['file.json']);
  });
});
