/**
 * Disk cache of the Data API (docs/01-ARCHITECTURE.md §6.4, D-14): `data/api-cache/`, one file per kind
 * (`videos.json`, `channels.json`, `categories.json`): id → `{ fetchedAt, found, item }`, the raw item of the
 * answer validated by a loose schema, without the long texts nobody reads (description, thumbnails,
 * translations, D-79); `found: false` for an id the API does not know (never asked again). `quota.json` holds the
 * quota day (Pacific time) and the units spent that day by YT-HD. Never the key, never a URL. Node only;
 * validated by zod when read, written atomically, entries sorted by id (a stable fingerprint).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { ApiCategorySchema, ApiChannelSchema, ApiVideoSchema, quotaDay } from './data-api.ts';
import { writeFileAtomic } from './files.ts';

export const API_CACHE_FORMAT = 'yohida-api-cache';
export const API_CACHE_VERSION = 1;
export const API_QUOTA_FORMAT = 'yohida-api-quota';

export const API_CACHE_KINDS = ['videos', 'channels', 'categories'] as const;
export type ApiCacheKind = (typeof API_CACHE_KINDS)[number];

const InstantSchema = z.iso.datetime({ offset: true });

const ITEM_SCHEMAS = {
  videos: ApiVideoSchema,
  channels: ApiChannelSchema,
  categories: ApiCategorySchema,
} as const;

type ItemOf<K extends ApiCacheKind> = z.infer<(typeof ITEM_SCHEMAS)[K]>;

export type CacheEntry<T> = { fetchedAt: string; found: true; item: T } | { fetchedAt: string; found: false };

function fileSchema<K extends ApiCacheKind>(kind: K) {
  const entry = z.discriminatedUnion('found', [
    z.strictObject({ fetchedAt: InstantSchema, found: z.literal(true), item: ITEM_SCHEMAS[kind] }),
    z.strictObject({ fetchedAt: InstantSchema, found: z.literal(false) }),
  ]);
  return z.strictObject({
    format: z.literal(API_CACHE_FORMAT),
    version: z.literal(API_CACHE_VERSION),
    kind: z.literal(kind),
    entries: z.record(z.string(), entry),
  });
}

const QuotaFileSchema = z.strictObject({
  format: z.literal(API_QUOTA_FORMAT),
  version: z.literal(API_CACHE_VERSION),
  /** Quota day, 'YYYY-MM-DD' in Los Angeles. */
  day: z.iso.date(),
  /** Units spent by YT-HD that quota day. */
  units: z.number().int().nonnegative(),
  /** The API answered `quotaExceeded` that day: no more calls until the reset. */
  exhausted: z.boolean(),
});
export type QuotaState = z.infer<typeof QuotaFileSchema>;

export type ApiCache = {
  videos: Map<string, CacheEntry<ItemOf<'videos'>>>;
  channels: Map<string, CacheEntry<ItemOf<'channels'>>>;
  categories: Map<string, CacheEntry<ItemOf<'categories'>>>;
};

export const emptyApiCache = (): ApiCache => ({
  videos: new Map(),
  channels: new Map(),
  categories: new Map(),
});

/** A cache file that cannot be read: the preparation stops rather than spend the quota again. */
export class ApiCacheError extends Error {
  override name = 'ApiCacheError';
}

const fileOf = (dir: string, kind: ApiCacheKind) => join(dir, `${kind}.json`);
export const quotaFile = (dir: string) => join(dir, 'quota.json');

function readKind<K extends ApiCacheKind>(dir: string, kind: K): Map<string, CacheEntry<ItemOf<K>>> {
  const path = fileOf(dir, kind);
  if (!existsSync(path)) return new Map();
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new ApiCacheError(`data/api-cache/${kind}.json : pas un JSON lisible.`);
  }
  const parsed = fileSchema(kind).safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    throw new ApiCacheError(
      `data/api-cache/${kind}.json : cache invalide (${first === undefined ? '' : `${first.path.join('.')} : ${first.message}`}).`,
    );
  }
  return new Map(Object.entries(parsed.data.entries) as [string, CacheEntry<ItemOf<K>>][]);
}

/** Reads and validates the cache in `dir` (a missing file is an empty kind); throws ApiCacheError. */
export function readApiCache(dir: string): ApiCache {
  return {
    videos: readKind(dir, 'videos'),
    channels: readKind(dir, 'channels'),
    categories: readKind(dir, 'categories'),
  };
}

/** The text of one kind's file: entries sorted by id, compact. */
export function cacheText(kind: ApiCacheKind, entries: ReadonlyMap<string, CacheEntry<unknown>>): string {
  const sorted = [...entries.keys()].sort();
  const record: Record<string, CacheEntry<unknown>> = {};
  for (const id of sorted) record[id] = entries.get(id) as CacheEntry<unknown>;
  return JSON.stringify({ format: API_CACHE_FORMAT, version: API_CACHE_VERSION, kind, entries: record });
}

/** Writes the kinds of the cache that have entries (a kind never asked keeps no file). */
export function writeApiCache(
  dir: string,
  cache: ApiCache,
  kinds: readonly ApiCacheKind[] = API_CACHE_KINDS,
) {
  for (const kind of kinds) {
    if (cache[kind].size === 0 && !existsSync(fileOf(dir, kind))) continue;
    writeFileAtomic(fileOf(dir, kind), cacheText(kind, cache[kind]));
  }
}

/**
 * Fingerprint of the cache (`sources.apiCache` of the dataset): SHA-256 of its three data files, with their
 * names; null when there is none. `quota.json` does not count: it does not change the dataset.
 */
export function apiCacheFingerprint(dir: string): string | null {
  const hash = createHash('sha256');
  let any = false;
  for (const kind of API_CACHE_KINDS) {
    const path = fileOf(dir, kind);
    if (!existsSync(path)) continue;
    any = true;
    hash.update(`${kind}\n`);
    hash.update(readFileSync(path));
    hash.update('\n');
  }
  return any ? hash.digest('hex') : null;
}

/** The quota state of the quota day of `nowMs`: what an older day counted does not count any more. */
export function readQuota(dir: string, nowMs: number): QuotaState {
  const day = quotaDay(nowMs);
  const fresh: QuotaState = {
    format: API_QUOTA_FORMAT,
    version: API_CACHE_VERSION,
    day,
    units: 0,
    exhausted: false,
  };
  const path = quotaFile(dir);
  if (!existsSync(path)) return fresh;
  let json: unknown;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    throw new ApiCacheError('data/api-cache/quota.json : pas un JSON lisible.');
  }
  const parsed = QuotaFileSchema.safeParse(json);
  if (!parsed.success) throw new ApiCacheError('data/api-cache/quota.json : compte du quota invalide.');
  return parsed.data.day === day ? parsed.data : fresh;
}

export function writeQuota(dir: string, quota: QuotaState) {
  writeFileAtomic(quotaFile(dir), JSON.stringify(quota));
}

const LONG_SNIPPET_FIELDS = ['description', 'thumbnails', 'localized'] as const;

/**
 * The item as the cache keeps it (D-79): the raw answer without the snippet's description, thumbnails and
 * translations, which YT-HD does not read and which would make the cache ten times larger.
 */
export function trimItem<T extends { snippet?: unknown }>(item: T): T {
  if (item.snippet === undefined || item.snippet === null || typeof item.snippet !== 'object') return item;
  const snippet: Record<string, unknown> = { ...(item.snippet as Record<string, unknown>) };
  for (const field of LONG_SNIPPET_FIELDS) delete snippet[field];
  return { ...item, snippet };
}
