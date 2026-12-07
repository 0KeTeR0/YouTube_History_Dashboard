/**
 * The preparation (`npm run ingest`, docs/01-ARCHITECTURE.md §2.1): latest backup → validation → normalisation
 * and controls → `data/dataset.json`, written atomically (temporary file, then rename). Nothing is rewritten
 * when the fingerprints of the sources are unchanged, unless `force`. Writes only the dataset file (01 §5.4).
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { z } from 'zod';
import {
  DATASET_FORMAT,
  DATASET_VERSION,
  type Dataset,
  type DatasetReport,
  type DatasetSources,
  DatasetSourcesSchema,
  parseDataset,
} from '../core/dataset.ts';
import { TIME_ZONE } from '../core/time.ts';
import {
  type BackupCandidate,
  type BackupChoice,
  decodeBackupFile,
  findLatestBackup,
  readBackupCandidate,
  sha256,
} from './backup-file.ts';
import { builderFingerprint } from './builder.ts';
import { normalizeBackup } from './normalize.ts';

export type IngestOptions = {
  /** Folder of the backups (the latest is taken), unless `backupFile`. */
  backupFolder: string;
  /** `--backup <file>`. */
  backupFile?: string | undefined;
  datasetPath: string;
  /** `--force`: rebuild even if nothing changed. */
  force?: boolean | undefined;
  /** Fingerprint of the preparation code (tests pass a fixed one). */
  builder?: string | undefined;
  now?: (() => Date) | undefined;
  /** Called once a rebuild is decided, before the slow part (validation, normalisation): `npm start` says so. */
  onRebuild?: (() => void) | undefined;
};

export type IngestTimings = { readMs: number; validateMs: number; normalizeMs: number; writeMs: number };

export type IngestResult = {
  backup: BackupCandidate;
  skipped: BackupChoice['skipped'];
  sources: DatasetSources;
} & (
  | { status: 'unchanged' }
  | { status: 'written'; report: DatasetReport; bytes: number; timings: IngestTimings; totalMs: number }
);

const ExistingSchema = z.object({
  format: z.literal(DATASET_FORMAT),
  version: z.literal(DATASET_VERSION),
  timeZone: z.literal(TIME_ZONE),
  sources: DatasetSourcesSchema,
});

/** The sources of the dataset already written, when it is one this code would write the same way. */
function existingSources(path: string): DatasetSources | null {
  if (!existsSync(path)) return null;
  try {
    const parsed = ExistingSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')));
    return parsed.success ? parsed.data.sources : null;
  } catch {
    return null;
  }
}

/** Same fingerprints (the file name included: it is shown by the interface). */
export function sameSources(a: DatasetSources, b: DatasetSources): boolean {
  return (
    a.backup.file === b.backup.file &&
    a.backup.createdAt === b.backup.createdAt &&
    a.backup.formatVersion === b.backup.formatVersion &&
    a.backup.sha256 === b.backup.sha256 &&
    a.apiCache === b.apiCache &&
    a.takeout === b.takeout &&
    a.builder === b.builder
  );
}

/** Waits synchronously (retry of a rename refused by Windows while another process reads the file). */
function pause(ms: number) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Writes `text` to `path` through a temporary file and a rename, so a reader never sees half a file. */
export function writeFileAtomic(path: string, text: string) {
  mkdirSync(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  writeFileSync(temporary, text, 'utf8');
  for (let attempt = 1; ; attempt++) {
    try {
      renameSync(temporary, path);
      return;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (attempt >= 5 || (code !== 'EPERM' && code !== 'EBUSY' && code !== 'EACCES')) {
        rmSync(temporary, { force: true });
        throw error;
      }
      pause(100 * attempt);
    }
  }
}

export async function ingest(options: IngestOptions): Promise<IngestResult> {
  const start = performance.now();
  const choice: BackupChoice =
    options.backupFile === undefined
      ? findLatestBackup(options.backupFolder)
      : { chosen: readBackupCandidate(options.backupFile), skipped: [] };
  const backup = choice.chosen;
  const sources: DatasetSources = {
    backup: {
      file: backup.name,
      createdAt: backup.head.createdAt,
      formatVersion: backup.head.version,
      sha256: sha256(backup.bytes),
    },
    apiCache: null,
    takeout: null,
    builder: options.builder ?? builderFingerprint(),
  };
  const readMs = performance.now() - start;

  const previous = existingSources(options.datasetPath);
  if (options.force !== true && previous !== null && sameSources(previous, sources)) {
    return { status: 'unchanged', backup, skipped: choice.skipped, sources };
  }

  options.onRebuild?.();
  const validateStart = performance.now();
  const decoded = await decodeBackupFile(backup);
  const validateMs = performance.now() - validateStart;

  const normalizeStart = performance.now();
  const normalized = normalizeBackup(decoded.data, TIME_ZONE);
  const dataset: Dataset = {
    format: DATASET_FORMAT,
    version: DATASET_VERSION,
    createdAt: (options.now?.() ?? new Date()).toISOString(),
    timeZone: TIME_ZONE,
    sources,
    report: normalized.report,
    channels: normalized.channels,
    videos: normalized.videos,
    viewings: normalized.viewings,
  };
  // The same schema as the reader's: an invalid dataset is never written.
  const text = JSON.stringify(parseDataset(dataset));
  const normalizeMs = performance.now() - normalizeStart;

  const writeStart = performance.now();
  writeFileAtomic(options.datasetPath, text);
  const writeMs = performance.now() - writeStart;

  return {
    status: 'written',
    backup,
    skipped: choice.skipped,
    sources,
    report: normalized.report,
    bytes: Buffer.byteLength(text, 'utf8'),
    timings: { readMs, validateMs, normalizeMs, writeMs },
    totalMs: performance.now() - start,
  };
}
