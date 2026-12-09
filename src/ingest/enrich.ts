/**
 * Enrichment by the Data API (docs/01-ARCHITECTURE.md §5.3, §6.4, D-14, D-78): asks for the videos, channels and
 * categories that the cache does not know, within the budget of the quota day, and keeps every answer (and every
 * absence) in the cache, so that nothing is ever asked twice. Stops cleanly on the budget, an exhausted quota, a
 * refused key or a lasting network failure, keeping what was received. Gone videos are never asked: the
 * extension already did, and the API did not know them (D-80). Node only.
 */
import {
  type ApiCache,
  type CacheEntry,
  type QuotaState,
  readQuota,
  trimItem,
  writeApiCache,
  writeQuota,
} from './api-cache.ts';
import {
  DATA_API_BATCH,
  DataApiClient,
  DataApiError,
  type DataApiErrorKind,
  type FetchLike,
  nextQuotaReset,
} from './data-api.ts';

/** The ids the cache does not know yet. */
export type ApiPlan = { videos: string[]; channels: string[] };

/** The videos (not gone) and channels of the dataset that the cache does not know. */
export function apiPlan(
  videoIds: readonly string[],
  channelIds: readonly string[],
  cache: ApiCache,
): ApiPlan {
  return {
    videos: videoIds.filter((id) => !cache.videos.has(id)),
    channels: channelIds.filter((id) => !cache.channels.has(id)),
  };
}

/** Categories of the videos found that the category cache does not know. */
export function missingCategories(cache: ApiCache): string[] {
  const missing = new Set<string>();
  for (const entry of cache.videos.values()) {
    if (!entry.found) continue;
    const id = entry.item.snippet?.categoryId;
    if (id !== undefined && !cache.categories.has(id)) missing.add(id);
  }
  return [...missing].sort((a, b) => Number(a) - Number(b) || (a < b ? -1 : 1));
}

const batches = (count: number) => Math.ceil(count / DATA_API_BATCH);

/**
 * Units it takes to ask for so many videos, channels and categories (1 per call of 50 ids at most), the names
 * of the categories of new videos counting for one call: an estimate, without retries.
 */
export function unitsFor(videos: number, channels: number, categories: number): number {
  return batches(videos) + batches(channels) + Math.max(batches(categories), videos > 0 ? 1 : 0);
}

/** Units it would take to ask for `plan` and the categories the cache misses. */
export function estimateUnits(plan: ApiPlan, cache: ApiCache): number {
  return unitsFor(plan.videos.length, plan.channels.length, missingCategories(cache).length);
}

export type EnrichStop = { kind: DataApiErrorKind | 'budget'; message: string };

export type EnrichCounts = { asked: number; found: number; missing: number };

export type EnrichOutcome = {
  /** Units spent by this run (calls, retries included). */
  units: number;
  /** The quota day after the run. */
  quota: QuotaState;
  budget: number;
  videos: EnrichCounts;
  channels: EnrichCounts;
  categories: EnrichCounts;
  /** Why the run stopped before the end; null when everything asked was answered. */
  stop: EnrichStop | null;
};

export type EnrichOptions = {
  key: string;
  budget: number;
  fetch: FetchLike;
  sleep: (ms: number) => Promise<void>;
  cacheDir: string;
  /** The cache, updated in place and written to `cacheDir`. */
  cache: ApiCache;
  plan: ApiPlan;
  now: () => Date;
  /** Calls at the same time (default 4). */
  concurrency?: number | undefined;
  /** Batches between two writes of the cache (default 20; and always at the end). */
  saveEvery?: number | undefined;
  retries?: number | undefined;
  backoffMs?: ((attempt: number) => number) | undefined;
};

/** The budget of the quota day is spent: refused before the call (no unit spent). */
class BudgetSpent extends Error {}

const parisTime = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'Europe/Paris',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function resetText(nowMs: number): string {
  return parisTime.format(new Date(nextQuotaReset(nowMs))).replace(' ', ' à ');
}

type Task =
  | { kind: 'videos'; ids: string[] }
  | { kind: 'channels'; ids: string[] }
  | { kind: 'categories'; ids: string[] };

const chunk = (ids: readonly string[]) =>
  Array.from({ length: batches(ids.length) }, (_, index) =>
    ids.slice(index * DATA_API_BATCH, (index + 1) * DATA_API_BATCH),
  );

/** Asks the API for `plan` (then the missing categories), within the budget; never throws an API error. */
export async function enrich(options: EnrichOptions): Promise<EnrichOutcome> {
  const { cache, budget, cacheDir } = options;
  const startMs = options.now().getTime();
  const quota = readQuota(cacheDir, startMs);
  const unitsBefore = quota.units;
  const counts = {
    videos: { asked: 0, found: 0, missing: 0 },
    channels: { asked: 0, found: 0, missing: 0 },
    categories: { asked: 0, found: 0, missing: 0 },
  };
  let stop: EnrichStop | null = null;
  const outcome = (): EnrichOutcome => ({
    units: quota.units - unitsBefore,
    quota,
    budget,
    ...counts,
    stop,
  });

  if (quota.exhausted) {
    stop = {
      kind: 'quota',
      message: `Quota du jour déjà épuisé : aucun appel avant sa remise à zéro (${resetText(startMs)}).`,
    };
    return outcome();
  }

  const client = new DataApiClient({
    apiKey: options.key,
    fetch: options.fetch,
    sleep: options.sleep,
    ...(options.retries === undefined ? {} : { retries: options.retries }),
    ...(options.backoffMs === undefined ? {} : { backoffMs: options.backoffMs }),
    beforeCall: () => {
      if (quota.units + 1 > budget) throw new BudgetSpent();
      quota.units++;
    },
  });

  let sinceSave = 0;
  const save = () => {
    writeApiCache(cacheDir, cache);
    writeQuota(cacheDir, quota);
    sinceSave = 0;
  };

  const record = <T extends { id: string; snippet?: unknown }>(
    target: Map<string, CacheEntry<T>>,
    tally: EnrichCounts,
    ids: readonly string[],
    items: readonly T[],
  ) => {
    const fetchedAt = options.now().toISOString();
    const byId = new Map(items.map((item) => [item.id, item]));
    for (const id of ids) {
      const item = byId.get(id);
      tally.asked++;
      if (item === undefined) {
        tally.missing++;
        target.set(id, { fetchedAt, found: false });
      } else {
        tally.found++;
        target.set(id, { fetchedAt, found: true, item: trimItem(item) });
      }
    }
  };

  const run = async (task: Task) => {
    switch (task.kind) {
      case 'videos':
        record(cache.videos, counts.videos, task.ids, await client.videos(task.ids));
        break;
      case 'channels':
        record(cache.channels, counts.channels, task.ids, await client.channels(task.ids));
        break;
      case 'categories':
        record(cache.categories, counts.categories, task.ids, await client.categories(task.ids));
        break;
    }
  };

  const fail = (error: unknown) => {
    if (stop !== null) return;
    if (error instanceof BudgetSpent) {
      stop = {
        kind: 'budget',
        message: `Budget du jour atteint (${budget} unités) : la suite au prochain lancement après la remise à zéro du quota (${resetText(options.now().getTime())}).`,
      };
    } else if (error instanceof DataApiError) {
      if (error.kind === 'quota') quota.exhausted = true;
      const after =
        error.kind === 'quota'
          ? ` Plus aucun appel avant sa remise à zéro (${resetText(options.now().getTime())}).`
          : error.kind === 'transient'
            ? ' La suite au prochain lancement.'
            : '';
      stop = { kind: error.kind, message: `${error.message}${after}` };
    } else {
      throw error;
    }
  };

  const runAll = async (tasks: Task[]) => {
    let next = 0;
    const worker = async () => {
      while (stop === null && next < tasks.length) {
        const task = tasks[next++] as Task;
        try {
          await run(task);
          if (++sinceSave >= (options.saveEvery ?? 20)) save();
        } catch (error) {
          fail(error);
        }
      }
    };
    const width = Math.max(1, Math.min(options.concurrency ?? 4, tasks.length));
    await Promise.all(Array.from({ length: width }, worker));
  };

  try {
    await runAll([
      ...chunk(options.plan.videos).map((ids): Task => ({ kind: 'videos', ids })),
      ...chunk(options.plan.channels).map((ids): Task => ({ kind: 'channels', ids })),
    ]);
    if (stop === null) {
      await runAll(chunk(missingCategories(cache)).map((ids): Task => ({ kind: 'categories', ids })));
    }
  } finally {
    // Whatever happened, what was received is kept.
    save();
  }
  return outcome();
}
