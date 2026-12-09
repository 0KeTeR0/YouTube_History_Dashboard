/**
 * A synthetic YouTube Data API for the tests (P7, 01 §5.3): recorded-style answers built by functions, never the
 * network, with invented ids, numbers and names (D-24, D-25). `fakeApi` answers `videos.list`,
 * `channels.list` and `videoCategories.list` from a small world, records every call, and fails on demand.
 */
import type { ApiCache, CacheEntry } from '../../src/ingest/api-cache.ts';
import { emptyApiCache } from '../../src/ingest/api-cache.ts';
import type { ApiCategory, ApiChannel, ApiVideo, FetchLike } from '../../src/ingest/data-api.ts';
import { channelId, videoId } from './backup.ts';

/** A key of the right shape, invented: it must never appear in any output. */
export const FAKE_KEY = 'AIzaFAKEkeyFORtests_only-0123456789abcd';

const WIKI = 'https://en.wikipedia.org/wiki/';

/** A video item as `videos.list` answers it, long texts included (the cache drops them). */
export function apiVideo(
  n: number,
  options: {
    channel?: number;
    views?: number | null;
    likes?: number | null;
    category?: string;
    topics?: string[];
    audio?: string;
    language?: string;
  } = {},
): ApiVideo {
  const statistics: Record<string, string> = {};
  if (options.views !== null) statistics.viewCount = String(options.views ?? 1000 * n);
  if (options.likes !== null) statistics.likeCount = String(options.likes ?? 10 * n);
  const snippet: Record<string, unknown> = {
    title: `Vidéo ${n}`,
    channelId: channelId(options.channel ?? 1),
    publishedAt: '2020-01-15T12:00:00Z',
    categoryId: options.category ?? '20',
    description: `Une longue description inventée de la vidéo ${n}.`,
    thumbnails: { default: { url: `https://i.example.invalid/${n}.jpg` } },
    localized: { title: `Video ${n}`, description: 'Invented.' },
    liveBroadcastContent: 'none',
  };
  if (options.audio !== undefined) snippet.defaultAudioLanguage = options.audio;
  if (options.language !== undefined) snippet.defaultLanguage = options.language;
  return {
    kind: 'youtube#video',
    id: videoId(n),
    snippet,
    contentDetails: { duration: 'PT10M' },
    statistics,
    topicDetails: { topicCategories: (options.topics ?? ['Video_game_culture']).map((name) => WIKI + name) },
  } as ApiVideo;
}

/** A channel item as `channels.list` answers it. */
export function apiChannel(
  n: number,
  options: {
    subscribers?: number | null;
    videoCount?: number;
    views?: number;
    topics?: string[];
    country?: string;
  } = {},
): ApiChannel {
  const hidden = options.subscribers === null;
  const statistics: Record<string, unknown> = {
    viewCount: String(options.views ?? 1_000_000 * n),
    hiddenSubscriberCount: hidden,
    videoCount: String(options.videoCount ?? 100),
  };
  if (!hidden) statistics.subscriberCount = String(options.subscribers ?? 10_000 * n);
  const snippet: Record<string, unknown> = {
    title: `Chaîne ${n}`,
    description: 'Une description inventée.',
    thumbnails: { default: { url: `https://yt3.example.invalid/${n}.jpg` } },
  };
  if (options.country !== undefined) snippet.country = options.country;
  return {
    kind: 'youtube#channel',
    id: channelId(n),
    snippet,
    statistics,
    topicDetails: { topicCategories: (options.topics ?? ['Entertainment']).map((name) => WIKI + name) },
  } as ApiChannel;
}

export function apiCategory(id: string, title: string): ApiCategory {
  return { kind: 'youtube#videoCategory', id, snippet: { title, assignable: true } };
}

/** An error answer of the API, as Google writes it. */
export function apiErrorBody(code: number, reason: string, message = 'Invented error message.') {
  return { error: { code, message, errors: [{ message, domain: 'youtube', reason }], status: 'X' } };
}

export type FakeCall = { url: string; resource: string; ids: string[]; headers: Record<string, string> };

/** What to do at call number `at` (1-based): answer an error, or fail like the network. */
export type FakeFailure = { at: number } & ({ status: number; body: unknown } | { network: true });

export type FakeWorld = { videos?: ApiVideo[]; channels?: ApiChannel[]; categories?: ApiCategory[] };

export function fakeApi(world: FakeWorld, failures: FakeFailure[] = []) {
  const items = {
    videos: new Map((world.videos ?? []).map((item) => [item.id, item])),
    channels: new Map((world.channels ?? []).map((item) => [item.id, item])),
    videoCategories: new Map((world.categories ?? []).map((item) => [item.id, item])),
  };
  const calls: FakeCall[] = [];
  const fetch: FetchLike = async (url, init) => {
    const parsed = new URL(url);
    const resource = parsed.pathname.split('/').at(-1) ?? '';
    const ids = (parsed.searchParams.get('id') ?? '').split(',').filter((id) => id !== '');
    calls.push({ url, resource, ids, headers: init.headers });
    const failure = failures.find((entry) => entry.at === calls.length);
    if (failure !== undefined) {
      if ('network' in failure) throw new Error(`fetch failed: ${url} ${JSON.stringify(init.headers)}`);
      return { ok: false, status: failure.status, json: async () => failure.body };
    }
    const table = items[resource as keyof typeof items];
    if (table === undefined)
      return { ok: false, status: 404, json: async () => apiErrorBody(404, 'notFound') };
    const found = ids.map((id) => table.get(id)).filter((item) => item !== undefined);
    return {
      ok: true,
      status: 200,
      json: async () => ({ kind: `youtube#${resource}ListResponse`, items: found }),
    };
  };
  return { fetch, calls, units: () => calls.length };
}

/** A cache of the API already filled with these items (the tests of the interface use it). */
export function cacheOf(
  world: FakeWorld & { missingVideos?: string[]; missingChannels?: string[] },
  fetchedAt = '2026-12-07T18:00:00.000Z',
): ApiCache {
  const cache = emptyApiCache();
  const found = <T>(item: T): CacheEntry<T> => ({ fetchedAt, found: true, item });
  for (const item of world.videos ?? []) cache.videos.set(item.id, found(item));
  for (const item of world.channels ?? []) cache.channels.set(item.id, found(item));
  for (const item of world.categories ?? []) cache.categories.set(item.id, found(item));
  for (const id of world.missingVideos ?? []) cache.videos.set(id, { fetchedAt, found: false });
  for (const id of world.missingChannels ?? []) cache.channels.set(id, { fetchedAt, found: false });
  return cache;
}
