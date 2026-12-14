import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { type BackupError, decodeBackup, parseBackup } from '../src/core/backup/backup.ts';
import {
  decodeBackupFile,
  defaultBackupFolder,
  findLatestBackup,
  IngestError,
  readBackupCandidate,
  readBackupHead,
} from '../src/ingest/backup-file.ts';
import { activity, backupDocument, gzipJson, sampleTables } from './fixtures/backup.ts';

const folder = () => mkdtempSync(join(tmpdir(), 'yohida-backups-'));

describe('decodeBackup (copied from YT-Historian)', () => {
  it('reads a version 2 backup as a version 3 one, without devices nor dated day', async () => {
    const backup = await decodeBackup(gzipJson(backupDocument(sampleTables())));
    expect(backup.version).toBe(3);
    expect(backup.data.videos).toHaveLength(4);
    expect(
      backup.data.watchEvents.every((event) => event.devices === null && event.historyDay === null),
    ).toBe(true);
  });

  it('reads a version 1 backup as a current one, without removal attempts', async () => {
    const backup = await decodeBackup(gzipJson(backupDocument(sampleTables(), { version: 1 })));
    expect(backup.version).toBe(3);
    expect(backup.data.removalAttempts).toEqual([]);
  });

  it('reads a version 3 backup: viewings dated by "My Activity", with their devices and dated day', async () => {
    const tables = sampleTables();
    tables.watchEvents = [
      ...(tables.watchEvents ?? []),
      activity(3, '2025-06-03T23:30:00.000Z', '2025-06-03', ['Web', 'Android']),
    ];
    const backup = parseBackup(backupDocument(tables, { version: 3 }));
    expect(backup.data.watchEvents.at(-1)).toMatchObject({
      source: 'my_activity',
      devices: ['Web', 'Android'],
      historyDay: '2025-06-03',
    });
    // A my_activity viewing without its dated day, or another viewing with one, is refused.
    const broken = (patch: Record<string, unknown>, index: number) => {
      const document = backupDocument(tables, { version: 3 }) as { data: { watchEvents: object[] } };
      document.data.watchEvents[index] = { ...document.data.watchEvents[index], ...patch };
      return document;
    };
    const last = (tables.watchEvents?.length ?? 1) - 1;
    expect(() => parseBackup(broken({ historyDay: null }, last))).toThrow(
      expect.objectContaining({ code: 'invalid' }),
    );
    expect(() => parseBackup(broken({ historyDay: '2025-06-03' }, 0))).toThrow(
      expect.objectContaining({ code: 'invalid' }),
    );
  });

  it('refuses an unknown version', () => {
    const document = backupDocument(sampleTables(), { version: 4 });
    expect(() => parseBackup(document)).toThrow(expect.objectContaining({ code: 'unsupported_version' }));
  });

  it('refuses what is not gzip, a corrupt gzip, what is not JSON, not a backup', async () => {
    const codeOf = (bytes: Uint8Array) =>
      decodeBackup(bytes).then(
        () => 'ok',
        (error: BackupError) => error.code,
      );
    const good = gzipJson(backupDocument(sampleTables()));
    expect(await codeOf(new TextEncoder().encode('{"format":"yt-historian-backup"}'))).toBe('not_gzip');
    expect(await codeOf(good.subarray(0, good.length - 40))).toBe('not_gzip');
    expect(await codeOf(gzipSync(Buffer.from('not json')))).toBe('not_json');
    expect(await codeOf(gzipJson({ format: 'something-else', version: 2 }))).toBe('not_a_backup');
  });

  it('validates the whole file: counts, references', () => {
    const document = backupDocument(sampleTables());
    (document.counts as Record<string, number>).videos = 99;
    expect(() => parseBackup(document)).toThrow(expect.objectContaining({ code: 'invalid' }));
    const orphan = backupDocument({ ...sampleTables(), channels: [] });
    expect(() => parseBackup(orphan)).toThrow(/unknown channel/);
  });
});

describe('readBackupHead', () => {
  it('reads format, version and createdAt from the start of the file', () => {
    const head = readBackupHead(
      gzipJson(backupDocument(sampleTables(), { createdAt: '2026-11-30T08:00:00.000Z' })),
    );
    expect(head).toEqual({
      format: 'yt-historian-backup',
      version: 2,
      createdAt: '2026-11-30T08:00:00.000Z',
    });
  });

  it('decodes the whole file when the fields come in another order', () => {
    const { createdAt, ...rest } = backupDocument(sampleTables(), { createdAt: '2026-11-30T08:00:00.000Z' });
    const reordered = { data: rest.data, ...rest, createdAt };
    expect(readBackupHead(gzipJson(reordered))?.createdAt).toBe('2026-11-30T08:00:00.000Z');
  });

  it('returns null for an unreadable file', () => {
    expect(readBackupHead(new TextEncoder().encode('garbage'))).toBeNull();
  });
});

describe('findLatestBackup', () => {
  it('reads YT-Historian in Downloads, never YT-Historian-dev', () => {
    expect(basename(defaultBackupFolder())).toBe('YT-Historian');
    expect(basename(join(defaultBackupFolder(), '..'))).toBe('Downloads');
  });

  it('takes the most recent internal createdAt, whatever the names', () => {
    const dir = folder();
    // The rotating names do not follow the dates.
    writeFileSync(
      join(dir, 'yt-historian-auto-1.yth-backup.json.gz'),
      gzipJson(backupDocument({}, { createdAt: '2026-12-06T10:00:00.000Z' })),
    );
    writeFileSync(
      join(dir, 'yt-historian-auto-2.yth-backup.json.gz'),
      gzipJson(backupDocument({}, { createdAt: '2026-12-07T10:00:00.000Z' })),
    );
    writeFileSync(
      join(dir, 'yt-historian-auto-3.yth-backup.json.gz'),
      gzipJson(backupDocument({}, { createdAt: '2026-12-05T10:00:00.000Z' })),
    );
    writeFileSync(join(dir, 'notes.txt'), 'not a backup');
    const choice = findLatestBackup(dir);
    expect(choice.chosen.name).toBe('yt-historian-auto-2.yth-backup.json.gz');
    expect(choice.skipped.map((file) => file.name).sort()).toEqual([
      'yt-historian-auto-1.yth-backup.json.gz',
      'yt-historian-auto-3.yth-backup.json.gz',
    ]);
  });

  it('leaves an unreadable file aside and says so', () => {
    const dir = folder();
    writeFileSync(join(dir, 'a.yth-backup.json.gz'), 'broken');
    writeFileSync(join(dir, 'b.yth-backup.json.gz'), gzipJson(backupDocument({})));
    const choice = findLatestBackup(dir);
    expect(choice.chosen.name).toBe('b.yth-backup.json.gz');
    expect(choice.skipped).toEqual([
      { name: 'a.yth-backup.json.gz', reason: expect.stringContaining('illisible') },
    ]);
  });

  it('says clearly when the folder is missing, empty, or without a readable backup', () => {
    const codeOf = (dir: string) => {
      try {
        findLatestBackup(dir);
        return 'ok';
      } catch (error) {
        return (error as IngestError).code;
      }
    };
    expect(codeOf(join(folder(), 'missing'))).toBe('missing_folder');
    expect(codeOf(folder())).toBe('empty_folder');
    const dir = folder();
    writeFileSync(join(dir, 'x.yth-backup.json.gz'), 'broken');
    expect(codeOf(dir)).toBe('no_readable_backup');
  });

  it('never looks into a sub-folder', () => {
    const dir = folder();
    mkdirSync(join(dir, 'old'));
    writeFileSync(join(dir, 'old', 'x.yth-backup.json.gz'), gzipJson(backupDocument({})));
    expect(() => findLatestBackup(dir)).toThrow(IngestError);
  });
});

describe('decodeBackupFile', () => {
  it('explains an unknown format version in French', async () => {
    const dir = folder();
    const path = join(dir, 'future.yth-backup.json.gz');
    writeFileSync(path, gzipJson(backupDocument(sampleTables(), { version: 4 })));
    await expect(decodeBackupFile(readBackupCandidate(path))).rejects.toThrow(
      /YT-Historian a changé son format : mettre à jour la copie des schémas/,
    );
  });

  it('refuses a missing or unreadable --backup file', () => {
    const dir = folder();
    expect(() => readBackupCandidate(join(dir, 'none.yth-backup.json.gz'))).toThrow(/introuvable/);
    writeFileSync(join(dir, 'bad.yth-backup.json.gz'), 'broken');
    expect(() => readBackupCandidate(join(dir, 'bad.yth-backup.json.gz'))).toThrow(/illisible/);
  });
});
