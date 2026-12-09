/**
 * The preparation (`npm run ingest`, docs/01-ARCHITECTURE.md §2.1): latest backup → validation → normalisation
 * and controls → Data API through its cache (P7) → `data/dataset.json`, written atomically (temporary file, then
 * rename). Nothing is rewritten when the fingerprints of the sources are unchanged and nothing is left to ask
 * the API, unless `force`. Writes only in `data/` (01 §5.4).
 *
 * The Data API (D-78): with a key and calls allowed, the videos, channels and categories the cache does not know
 * are asked for, within the budget of the quota day; without a key, or with `--no-api`, the cache is only read
 * and the report says what remains to ask, and for how many units.
 */
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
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
  type ApiCache,
  ApiCacheError,
  apiCacheFingerprint,
  emptyApiCache,
  readApiCache,
  readQuota,
} from './api-cache.ts';
import { apiFields } from './api-fields.ts';
import {
  type BackupCandidate,
  type BackupChoice,
  decodeBackupFile,
  findLatestBackup,
  IngestError,
  readBackupCandidate,
  sha256,
} from './backup-file.ts';
import { builderFingerprint } from './builder.ts';
import type { FetchLike } from './data-api.ts';
import { apiPlan, type EnrichOutcome, enrich, estimateUnits, unitsFor } from './enrich.ts';
import { writeFileAtomic } from './files.ts';
import { normalizeBackup } from './normalize.ts';

export { writeFileAtomic } from './files.ts';

/** The Data API side of the preparation (D-78). */
export type IngestApiOptions = {
  /** The key of `.env`; null without one (the preparation works and says so). */
  key: string | null;
  /** Units allowed per quota day (D-78). */
  budget: number;
  /** false with `--no-api`: the cache is read, nothing is asked. */
  calls: boolean;
  /** Injected by the tests (synthetic answers, never the network); Node's `fetch` otherwise. */
  fetch?: FetchLike | undefined;
  sleep?: ((ms: number) => Promise<void>) | undefined;
  concurrency?: number | undefined;
  retries?: number | undefined;
  backoffMs?: ((attempt: number) => number) | undefined;
};

export type IngestOptions = {
  /** Folder of the backups (the latest is taken), unless `backupFile`. */
  backupFolder: string;
  /** `--backup <file>`. */
  backupFile?: string | undefined;
  datasetPath: string;
  /** Folder of the Data API's cache; `api-cache` next to the dataset by default. */
  apiCacheDir?: string | undefined;
  /** The Data API; without it, no key: the cache is only read. */
  api?: IngestApiOptions | undefined;
  /** `--force`: rebuild even if nothing changed. */
  force?: boolean | undefined;
  /** Fingerprint of the preparation code (tests pass a fixed one). */
  builder?: string | undefined;
  now?: (() => Date) | undefined;
  /** Called once a rebuild is decided, before the slow part (validation, normalisation): `npm start` says so. */
  onRebuild?: (() => void) | undefined;
  /** Called before the Data API is asked, with the ids to ask and the estimated units. */
  onApiCalls?: ((plan: { videos: number; channels: number; units: number }) => void) | undefined;
};

export type IngestTimings = {
  readMs: number;
  validateMs: number;
  normalizeMs: number;
  apiMs: number;
  writeMs: number;
};

/** What the run did with the Data API, for the report. */
export type ApiStatus = {
  /** `no-key`: no key in `.env`; `no-api`: `--no-api`; `calls`: calls allowed (made only if something is missing). */
  mode: 'no-key' | 'no-api' | 'calls';
  budget: number;
  /** The calls of this run; null when none was made. */
  run: EnrichOutcome | null;
  /** What remains to ask after the run, and an estimate of its units. */
  pending: { videos: number; channels: number; categories: number; units: number };
  /** Units spent by YT-HD on the current quota day (Pacific time), and whether the quota was exhausted. */
  quota: { day: string; units: number; exhausted: boolean };
};

export type IngestResult = {
  backup: BackupCandidate;
  skipped: BackupChoice['skipped'];
  sources: DatasetSources;
  api: ApiStatus;
} & (
  | { status: 'unchanged' }
  | { status: 'written'; report: DatasetReport; bytes: number; timings: IngestTimings; totalMs: number }
);

const PendingSchema = z.object({ pending: z.number() });
const ExistingSchema = z.object({
  format: z.literal(DATASET_FORMAT),
  version: z.literal(DATASET_VERSION),
  timeZone: z.literal(TIME_ZONE),
  sources: DatasetSourcesSchema,
  report: z.object({
    api: z.object({ videos: PendingSchema, channels: PendingSchema, categories: PendingSchema }),
  }),
});
type Existing = z.infer<typeof ExistingSchema>;

/** The dataset already written, when it is one this code would write the same way. */
function existingDataset(path: string): Existing | null {
  if (!existsSync(path)) return null;
  try {
    const parsed = ExistingSchema.safeParse(JSON.parse(readFileSync(path, 'utf8')));
    return parsed.success ? parsed.data : null;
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
    (a.apiCache?.sha256 ?? null) === (b.apiCache?.sha256 ?? null) &&
    a.takeout === b.takeout &&
    a.builder === b.builder
  );
}

const nodeFetch: FetchLike = (url, init) => fetch(url, { ...init, signal: AbortSignal.timeout(30_000) });
const nodeSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function readCache(dir: string): ApiCache {
  try {
    return readApiCache(dir);
  } catch (error) {
    if (error instanceof ApiCacheError) {
      throw new IngestError(
        'api_cache',
        `${error.message} Rien n'est redemandé à sa place : réparer ou supprimer ce fichier (le supprimer redemande tout ce qu'il contenait, en unités de quota).`,
      );
    }
    throw error;
  }
}

function readQuotaState(dir: string, nowMs: number) {
  try {
    return readQuota(dir, nowMs);
  } catch (error) {
    if (error instanceof ApiCacheError) throw new IngestError('api_cache', error.message);
    throw error;
  }
}

export async function ingest(options: IngestOptions): Promise<IngestResult> {
  const start = performance.now();
  const now = options.now ?? (() => new Date());
  const cacheDir = options.apiCacheDir ?? join(dirname(options.datasetPath), 'api-cache');
  const api = options.api;
  const mode: ApiStatus['mode'] =
    api !== undefined && !api.calls ? 'no-api' : api === undefined || api.key === null ? 'no-key' : 'calls';
  const budget = api?.budget ?? 0;

  const choice: BackupChoice =
    options.backupFile === undefined
      ? findLatestBackup(options.backupFolder)
      : { chosen: readBackupCandidate(options.backupFile), skipped: [] };
  const backup = choice.chosen;
  const cacheSha = apiCacheFingerprint(cacheDir);
  const sources: DatasetSources = {
    backup: {
      file: backup.name,
      createdAt: backup.head.createdAt,
      formatVersion: backup.head.version,
      sha256: sha256(backup.bytes),
    },
    apiCache: cacheSha === null ? null : { sha256: cacheSha },
    takeout: null,
    builder: options.builder ?? builderFingerprint(),
  };
  const readMs = performance.now() - start;

  const quotaBefore = readQuotaState(cacheDir, now().getTime());
  const canCall = mode === 'calls' && !quotaBefore.exhausted && quotaBefore.units < budget;
  const previous = existingDataset(options.datasetPath);
  if (options.force !== true && previous !== null && sameSources(previous.sources, sources)) {
    const left = previous.report.api;
    const pending = left.videos.pending + left.channels.pending + left.categories.pending;
    if (!canCall || pending === 0) {
      return {
        status: 'unchanged',
        backup,
        skipped: choice.skipped,
        sources,
        api: {
          mode,
          budget,
          run: null,
          pending: {
            videos: left.videos.pending,
            channels: left.channels.pending,
            categories: left.categories.pending,
            units: unitsFor(left.videos.pending, left.channels.pending, left.categories.pending),
          },
          quota: { day: quotaBefore.day, units: quotaBefore.units, exhausted: quotaBefore.exhausted },
        },
      };
    }
  }

  options.onRebuild?.();
  const validateStart = performance.now();
  const decoded = await decodeBackupFile(backup);
  const validateMs = performance.now() - validateStart;

  const normalizeStart = performance.now();
  const normalized = normalizeBackup(decoded.data, TIME_ZONE);
  const normalizeMs = performance.now() - normalizeStart;

  // The Data API, through its cache (P7).
  const apiStart = performance.now();
  const cache = cacheSha === null ? emptyApiCache() : readCache(cacheDir);
  const videoIds = normalized.videos.filter((video) => !video.gone).map((video) => video.id);
  const channelIds = normalized.channels.map((channel) => channel.id);
  let run: EnrichOutcome | null = null;
  if (canCall && api !== undefined && api.key !== null) {
    const plan = apiPlan(videoIds, channelIds, cache);
    const units = estimateUnits(plan, cache);
    if (units > 0) {
      options.onApiCalls?.({ videos: plan.videos.length, channels: plan.channels.length, units });
      run = await enrich({
        key: api.key,
        budget,
        fetch: api.fetch ?? nodeFetch,
        sleep: api.sleep ?? nodeSleep,
        cacheDir,
        cache,
        plan,
        now,
        concurrency: api.concurrency,
        retries: api.retries,
        backoffMs: api.backoffMs,
      });
      const after = apiCacheFingerprint(cacheDir);
      sources.apiCache = after === null ? null : { sha256: after };
    }
  }
  const fields = apiFields(normalized.videos, normalized.channels, cache, TIME_ZONE);
  const quotaAfter = run?.quota ?? quotaBefore;
  const left = fields.report;
  const apiStatus: ApiStatus = {
    mode,
    budget,
    run,
    pending: {
      videos: left.videos.pending,
      channels: left.channels.pending,
      categories: left.categories.pending,
      units: estimateUnits(apiPlan(videoIds, channelIds, cache), cache),
    },
    quota: { day: quotaAfter.day, units: quotaAfter.units, exhausted: quotaAfter.exhausted },
  };
  const apiMs = performance.now() - apiStart;

  const buildStart = performance.now();
  const report: DatasetReport = { ...normalized.report, api: fields.report };
  const dataset: Dataset = {
    format: DATASET_FORMAT,
    version: DATASET_VERSION,
    createdAt: now().toISOString(),
    timeZone: TIME_ZONE,
    sources,
    report,
    channels: fields.channels,
    videos: fields.videos,
    viewings: normalized.viewings,
    categories: fields.categories,
    topics: fields.topics,
  };
  // The same schema as the reader's: an invalid dataset is never written.
  const text = JSON.stringify(parseDataset(dataset));
  const buildMs = performance.now() - buildStart;

  const writeStart = performance.now();
  writeFileAtomic(options.datasetPath, text);
  const writeMs = performance.now() - writeStart;

  return {
    status: 'written',
    backup,
    skipped: choice.skipped,
    sources,
    api: apiStatus,
    report,
    bytes: Buffer.byteLength(text, 'utf8'),
    timings: { readMs, validateMs, normalizeMs: normalizeMs + buildMs, apiMs, writeMs },
    totalMs: performance.now() - start,
  };
}
