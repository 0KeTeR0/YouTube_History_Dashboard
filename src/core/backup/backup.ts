/**
 * Reading a YT-Historian backup (docs/01-ARCHITECTURE.md §2.1 steps 1–2, §6.1): one gzip-compressed JSON
 * document, versioned. The WHOLE file is validated (rows, counts, unique keys, references) before anything is
 * used; a single defect stops the preparation.
 *
 * Copied from YT-Historian `src/core/backup.ts`, commit 6555a40 (14/12/2026), not imported (D-26,
 * docs/04-SOURCES.md §5). Adaptations:
 * - no `SettingsSchema`: the extension's settings are read as an opaque object (or null), never interpreted
 *   nor copied anywhere;
 * - no writing (`createBackup`, `encodeBackup`, `countsOf`, `backupFileName` left out);
 * - `removalTokens` is validated with the rest of the file and never copied into any output (01 §6.1).
 *
 * Version 2 adds the table `removalAttempts`; a version 1 file is read as a version 2 file without attempts.
 * Version 3 (YT-Historian D-79) adds `devices` and `historyDay` to the viewings and the values of "My Activity"
 * (source 'my_activity', runs 'activity_*', its D-78); a version 1 or 2 file is read with both null on every
 * viewing. Any other version is refused (`unsupported_version`): the schemas must then be copied again (D-26).
 */
import { z } from 'zod';
import {
  ChannelRowSchema,
  HealthEventRowSchema,
  ProgressObservationRowSchema,
  RemovalAttemptRowSchema,
  RemovalRowSchema,
  RemovalTokenRowSchema,
  SyncRunRowSchema,
  VideoRowSchema,
  WatchEventRowSchema,
} from './model.ts';

export const BACKUP_FORMAT = 'yt-historian-backup';
export const BACKUP_VERSION = 3;
/** Versions read (versions 1 and 2 are converted). */
export const READABLE_BACKUP_VERSIONS = [1, 2, BACKUP_VERSION] as const;
/** File name suffix (matched by .gitignore: backups are personal data). */
export const BACKUP_EXTENSION = '.yth-backup.json.gz';

/** Who wrote the file. */
export const BACKUP_ORIGINS = ['export', 'auto', 'migrate-v1'] as const;
export type BackupOrigin = (typeof BACKUP_ORIGINS)[number];

/** Tables of a backup, in import order (referenced rows first). */
export const BACKUP_TABLES = [
  'channels',
  'videos',
  'watchEvents',
  'progressObservations',
  'removals',
  'removalTokens',
  'syncRuns',
  'healthEvents',
  'removalAttempts',
] as const;
export type BackupTable = (typeof BACKUP_TABLES)[number];

export const BackupDataSchema = z.strictObject({
  channels: z.array(ChannelRowSchema),
  videos: z.array(VideoRowSchema),
  watchEvents: z.array(WatchEventRowSchema),
  progressObservations: z.array(ProgressObservationRowSchema),
  removals: z.array(RemovalRowSchema),
  removalTokens: z.array(RemovalTokenRowSchema),
  syncRuns: z.array(SyncRunRowSchema),
  healthEvents: z.array(HealthEventRowSchema),
  removalAttempts: z.array(RemovalAttemptRowSchema),
});
export type BackupData = z.infer<typeof BackupDataSchema>;

const Count = z.number().int().nonnegative();
export const BackupCountsSchema = z.strictObject(
  Object.fromEntries(BACKUP_TABLES.map((table) => [table, Count])) as Record<BackupTable, typeof Count>,
);
export type BackupCounts = z.infer<typeof BackupCountsSchema>;

/** Checks that only make sense on the whole document: counts, unique keys, references. */
function checkIntegrity(backup: { counts: BackupCounts; data: BackupData }, context: z.RefinementCtx) {
  const issue = (path: (string | number)[], message: string) =>
    context.addIssue({ code: 'custom', path, message });
  const { data } = backup;
  for (const table of BACKUP_TABLES) {
    if (data[table].length !== backup.counts[table]) {
      issue(['counts', table], `${table}: ${data[table].length} rows, ${backup.counts[table]} announced`);
    }
  }
  const unique = <T>(table: BackupTable, rows: readonly T[], key: (row: T) => string | number) => {
    const seen = new Set<string | number>();
    rows.forEach((row, index) => {
      const value = key(row);
      if (seen.has(value)) issue(['data', table, index], `${table}: duplicate key ${value}`);
      seen.add(value);
    });
    return seen;
  };
  const channels = unique('channels', data.channels, (row) => row.channelId);
  const videos = unique('videos', data.videos, (row) => row.videoId);
  unique('watchEvents', data.watchEvents, (row) => row.id);
  unique('watchEvents', data.watchEvents, (row) => `${row.videoId}\u0000${row.watchedAt}\u0000${row.source}`);
  unique('progressObservations', data.progressObservations, (row) => row.id);
  unique('removals', data.removals, (row) => row.videoId);
  unique('removalTokens', data.removalTokens, (row) => row.videoId);
  const runs = unique('syncRuns', data.syncRuns, (row) => row.id);
  unique('healthEvents', data.healthEvents, (row) => row.id);
  unique('removalAttempts', data.removalAttempts, (row) => row.id);

  data.videos.forEach((row, index) => {
    if (row.channelId !== null && !channels.has(row.channelId)) {
      issue(['data', 'videos', index, 'channelId'], `unknown channel ${row.channelId}`);
    }
  });
  for (const table of [
    'watchEvents',
    'progressObservations',
    'removals',
    'removalTokens',
    'removalAttempts',
  ] as const) {
    data[table].forEach((row, index) => {
      if (!videos.has(row.videoId)) issue(['data', table, index, 'videoId'], `unknown video ${row.videoId}`);
    });
  }
  data.progressObservations.forEach((row, index) => {
    if (row.syncRunId !== null && !runs.has(row.syncRunId)) {
      issue(['data', 'progressObservations', index, 'syncRunId'], `unknown sync run ${row.syncRunId}`);
    }
  });
}

export const BackupSchema = z
  .strictObject({
    format: z.literal(BACKUP_FORMAT),
    version: z.literal(BACKUP_VERSION),
    createdAt: z.iso.datetime(),
    origin: z.enum(BACKUP_ORIGINS),
    /** Version of the extension (or tool) that wrote it. */
    appVersion: z.string().max(50),
    counts: BackupCountsSchema,
    /** The extension's settings when written; null = none. Read as an opaque object: never interpreted here. */
    settings: z.record(z.string(), z.unknown()).nullable(),
    data: BackupDataSchema,
  })
  .superRefine(checkIntegrity);
export type Backup = z.infer<typeof BackupSchema>;

// ---------------------------------------------------------------------------------------------------------
// Decoding

export const BACKUP_ERROR_CODES = [
  'not_gzip',
  'not_json',
  'not_a_backup',
  'unsupported_version',
  'invalid',
] as const;
export type BackupErrorCode = (typeof BACKUP_ERROR_CODES)[number];

export class BackupError extends Error {
  override name = 'BackupError';
  readonly code: BackupErrorCode;

  constructor(code: BackupErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

async function pipe(bytes: Uint8Array, transform: DecompressionStream): Promise<Uint8Array> {
  const writer = transform.writable.getWriter();
  const written = writer.write(bytes as Uint8Array<ArrayBuffer>).then(() => writer.close());
  // A corrupt input fails the reader too: the writer's own rejection is not the one to report.
  written.catch(() => {});
  const reader = transform.readable.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    length += value.length;
  }
  await written;
  const result = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.length;
  }
  return result;
}

/** Decompresses and validates a backup file; throws BackupError. */
export async function decodeBackup(bytes: Uint8Array): Promise<Backup> {
  if (bytes.length < 2 || bytes[0] !== 0x1f || bytes[1] !== 0x8b) {
    throw new BackupError('not_gzip', 'Not a gzip file');
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(
      await pipe(bytes, new DecompressionStream('gzip')),
    );
  } catch {
    throw new BackupError('not_gzip', 'Corrupt gzip data');
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new BackupError('not_json', 'Not a JSON document');
  }
  return parseBackup(json);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * A version 1 document as a version 2 one: the same tables plus `removalAttempts`, empty. Anything else is left
 * as it is, for the validation to judge.
 */
function upgradeFromV1(json: Record<string, unknown>): Record<string, unknown> {
  const { counts, data } = json;
  return {
    ...json,
    version: 2,
    counts: isRecord(counts) && !('removalAttempts' in counts) ? { ...counts, removalAttempts: 0 } : counts,
    data: isRecord(data) && !('removalAttempts' in data) ? { ...data, removalAttempts: [] } : data,
  };
}

/**
 * A version 2 document as a version 3 one (YT-Historian D-79): every viewing gets `devices` and `historyDay`,
 * null (no viewing came from "My Activity" before). Anything else is left as it is, for the validation to judge.
 */
function upgradeFromV2(json: Record<string, unknown>): Record<string, unknown> {
  const { data } = json;
  if (!isRecord(data) || !Array.isArray(data.watchEvents)) return { ...json, version: BACKUP_VERSION };
  const watchEvents = data.watchEvents.map((event: unknown) =>
    isRecord(event) ? { devices: null, historyDay: null, ...event } : event,
  );
  return { ...json, version: BACKUP_VERSION, data: { ...data, watchEvents } };
}

/** Validates a decoded document (any readable version, converted); throws BackupError. */
export function parseBackup(json: unknown): Backup {
  const head = z.object({ format: z.literal(BACKUP_FORMAT), version: z.number() }).safeParse(json);
  if (!head.success) throw new BackupError('not_a_backup', 'Not a YT Historian backup');
  if (!(READABLE_BACKUP_VERSIONS as readonly number[]).includes(head.data.version)) {
    throw new BackupError('unsupported_version', `Unsupported backup version ${head.data.version}`);
  }
  let document = json as Record<string, unknown>;
  if (head.data.version === 1) document = upgradeFromV1(document);
  if (head.data.version <= 2) document = upgradeFromV2(document);
  const parsed = BackupSchema.safeParse(document);
  if (!parsed.success) {
    const first = parsed.error.issues.slice(0, 5).map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new BackupError(
      'invalid',
      `Invalid backup (${parsed.error.issues.length} problem(s)): ${first.join('; ')}`,
    );
  }
  return parsed.data;
}
