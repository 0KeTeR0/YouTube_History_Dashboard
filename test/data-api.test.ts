/**
 * The Data API (P7, docs/01-ARCHITECTURE.md §5.2, §5.3, §6.4): client, classification of errors, cache (nothing
 * asked twice, absences kept), budget and stop on an exhausted quota, the key absent from every output, the
 * preparation without key. Synthetic answers only, never the network (D-24, D-25).
 */
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeDataset } from '../src/core/dataset.ts';
import { apiCacheFingerprint, emptyApiCache, readApiCache, readQuota } from '../src/ingest/api-cache.ts';
import { apiEnvFromText, DEFAULT_API_BUDGET } from '../src/ingest/api-env.ts';
import { apiFields, mainLanguage, topicId, topicLabel } from '../src/ingest/api-fields.ts';
import {
  classifyApiError,
  DataApiClient,
  DataApiError,
  nextQuotaReset,
  quotaDay,
} from '../src/ingest/data-api.ts';
import { apiPlan, enrich, estimateUnits } from '../src/ingest/enrich.ts';
import { type IngestApiOptions, ingest } from '../src/ingest/ingest.ts';
import { ingestReportText } from '../src/ingest/report-text.ts';
import { backupDocument, channel, channelId, gzipJson, video, videoId, watch } from './fixtures/backup.ts';
import {
  apiCategory,
  apiChannel,
  apiErrorBody,
  apiVideo,
  FAKE_KEY,
  type FakeFailure,
  type FakeWorld,
  fakeApi,
} from './fixtures/data-api.ts';
import { normalizedFrom } from './fixtures/dataset.ts';

const noSleep = async () => {};
const BUILDER = 'a'.repeat(64);
/** 2026-12-07 at 20:00 UTC: 12:00 in Los Angeles, the quota day 2026-12-07. */
const NOW = new Date('2026-12-07T20:00:00.000Z');

function client(fetch: ReturnType<typeof fakeApi>['fetch'], options: { beforeCall?: () => void } = {}) {
  return new DataApiClient({ apiKey: FAKE_KEY, fetch, sleep: noSleep, ...options });
}

describe('Data API client', () => {
  it('asks the parts of 01 §6.4 by 50 ids, with the key in a header and never in the URL', async () => {
    const api = fakeApi({
      videos: [apiVideo(1)],
      channels: [apiChannel(1)],
      categories: [apiCategory('20', 'Jeux vidéo')],
    });
    const c = client(api.fetch);
    expect((await c.videos([videoId(1), videoId(2)])).map((item) => item.id)).toEqual([videoId(1)]);
    expect((await c.channels([channelId(1)]))[0]?.statistics?.subscriberCount).toBe('10000');
    expect((await c.categories(['20']))[0]?.snippet?.title).toBe('Jeux vidéo');
    expect(c.units).toBe(3);
    const [videos, channels, categories] = api.calls;
    expect(videos?.url).toContain('part=snippet%2CcontentDetails%2Cstatistics%2CtopicDetails');
    expect(channels?.url).toContain('part=snippet%2Cstatistics%2CtopicDetails');
    expect(categories?.url).toContain('hl=fr');
    for (const call of api.calls) {
      expect(call.url.startsWith('https://www.googleapis.com/youtube/v3/')).toBe(true);
      expect(call.url).not.toContain(FAKE_KEY);
      expect(call.url).not.toMatch(/[?&]key=/);
      expect(call.headers['x-goog-api-key']).toBe(FAKE_KEY);
    }
  });

  it('retries a transient failure, each try costing a unit, and never forwards a network error', async () => {
    const api = fakeApi({ videos: [apiVideo(1)] }, [
      { at: 1, network: true },
      { at: 2, status: 503, body: apiErrorBody(503, 'backendError') },
    ]);
    const c = client(api.fetch);
    expect(await c.videos([videoId(1)])).toHaveLength(1);
    expect(c.units).toBe(3);

    const down = fakeApi(
      {},
      [1, 2, 3, 4].map((at): FakeFailure => ({ at, network: true })),
    );
    const error = await client(down.fetch)
      .videos([videoId(1)])
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DataApiError);
    expect((error as DataApiError).kind).toBe('transient');
    expect(String((error as Error).message)).not.toContain(FAKE_KEY);
    expect(String((error as Error).message)).not.toContain('googleapis');
    expect(down.calls).toHaveLength(4);
  });

  it('refuses an answer it does not recognise', async () => {
    const fetch = async () => ({ ok: true, status: 200, json: async () => ({ items: [{ nope: 1 }] }) });
    await expect(client(fetch).videos([videoId(1)])).rejects.toMatchObject({
      kind: 'unexpected',
      reason: 'unrecognised_response',
    });
  });

  it('asks nothing when the budget refuses the call', async () => {
    const api = fakeApi({ videos: [apiVideo(1)] });
    const c = client(api.fetch, {
      beforeCall: () => {
        throw new Error('budget');
      },
    });
    await expect(c.videos([videoId(1)])).rejects.toThrow('budget');
    expect(api.calls).toHaveLength(0);
  });
});

describe('classification of the errors of the API', () => {
  it('tells an exhausted quota, a refused key, a transient failure and the rest apart', () => {
    expect(classifyApiError(403, apiErrorBody(403, 'quotaExceeded')).kind).toBe('quota');
    expect(classifyApiError(403, apiErrorBody(403, 'dailyLimitExceeded')).kind).toBe('quota');
    expect(classifyApiError(429, apiErrorBody(429, 'rateLimitExceeded')).kind).toBe('transient');
    expect(classifyApiError(500, null).kind).toBe('transient');
    expect(classifyApiError(503, apiErrorBody(503, 'backendError')).kind).toBe('transient');
    expect(classifyApiError(400, apiErrorBody(400, 'keyInvalid')).kind).toBe('key');
    expect(classifyApiError(403, apiErrorBody(403, 'accessNotConfigured')).message).toMatch(/pas activée/);
    expect(classifyApiError(403, apiErrorBody(403, 'API_KEY_HTTP_REFERRER_BLOCKED')).kind).toBe('key');
    expect(classifyApiError(400, apiErrorBody(400, 'badRequest', 'API key not valid.')).kind).toBe('key');
    expect(classifyApiError(403, apiErrorBody(403, 'somethingElse')).kind).toBe('key');
    expect(classifyApiError(400, apiErrorBody(400, 'invalidParameter')).kind).toBe('unexpected');
    expect(classifyApiError(404, 'not json').kind).toBe('unexpected');
  });

  it('never repeats the message of the API', () => {
    const error = classifyApiError(400, apiErrorBody(400, 'invalidParameter', `bad ${FAKE_KEY}`));
    expect(error.message).not.toContain(FAKE_KEY);
  });
});

describe('quota day', () => {
  it('turns at midnight in Los Angeles, summer and winter', () => {
    expect(quotaDay(Date.parse('2026-12-08T07:59:00Z'))).toBe('2026-12-07');
    expect(quotaDay(Date.parse('2026-12-08T08:00:00Z'))).toBe('2026-12-08');
    expect(quotaDay(Date.parse('2026-07-08T06:59:00Z'))).toBe('2026-07-07');
    expect(quotaDay(Date.parse('2026-07-08T07:00:00Z'))).toBe('2026-07-08');
    expect(nextQuotaReset(Date.parse('2026-12-07T20:00:00Z'))).toBe('2026-12-08T08:00:00.000Z');
  });
});

describe('.env', () => {
  it('reads the key and the budget, and never repeats a key it refuses', () => {
    expect(apiEnvFromText('')).toEqual({ key: null, budget: DEFAULT_API_BUDGET, problems: [] });
    expect(apiEnvFromText(`YOUTUBE_API_KEY=${FAKE_KEY}\nYOUTUBE_API_BUDGET=700\n`)).toEqual({
      key: FAKE_KEY,
      budget: 700,
      problems: [],
    });
    const bad = apiEnvFromText('YOUTUBE_API_KEY=not a key!\nYOUTUBE_API_BUDGET=9000');
    expect(bad.key).toBeNull();
    expect(bad.budget).toBe(DEFAULT_API_BUDGET);
    expect(bad.problems).toHaveLength(2);
    expect(bad.problems.join(' ')).not.toContain('not a key');
    expect(apiEnvFromText('YOUTUBE_API_BUDGET=5001').problems).toHaveLength(1);
    expect(apiEnvFromText('YOUTUBE_API_BUDGET=5000').budget).toBe(5000);
  });
});

describe('fields of the dataset from the cache', () => {
  it('normalises the language, labels the topics, keeps hidden subscribers apart', () => {
    expect(mainLanguage('fr-CA')).toBe('fr');
    expect(mainLanguage('en_US')).toBe('en');
    expect(mainLanguage('zxx')).toBe('zxx');
    expect(mainLanguage('und')).toBeNull();
    expect(mainLanguage('x')).toBeNull();
    expect(topicId('https://en.wikipedia.org/wiki/Action-adventure_game')).toBe('Action-adventure_game');
    expect(topicId('https://en.wikipedia.org/wiki/Lifestyle_(sociology)')).toBe('Lifestyle_(sociology)');
    expect(topicId('https://en.wikipedia.org/wiki/A,_b')).toBe('A%2C_b');
    expect(topicLabel('Video_game_culture')).toEqual({ label: 'Jeux vidéo', broad: true });
    expect(topicLabel('Humour')).toEqual({ label: 'Humour', broad: false });
    expect(topicLabel('Some_other_article')).toEqual({ label: 'Some other article', broad: false });

    const data = normalizedFrom({
      channels: [channel(1), channel(2)],
      videos: [video(1, 1), video(2, 2), video(3, null), video(4, 1)],
      watchEvents: [1, 2, 3, 4].map((n) => watch(n, '2025-01-01T10:00:00.000Z')),
    });
    const cache = emptyApiCache();
    const at = '2026-12-07T23:30:00.000Z';
    cache.videos.set(videoId(1), {
      fetchedAt: at,
      found: true,
      item: apiVideo(1, {
        audio: 'fr-FR',
        language: 'en',
        topics: ['Humour', 'Entertainment'],
        category: '23',
      }),
    });
    cache.videos.set(videoId(2), {
      fetchedAt: at,
      found: true,
      item: apiVideo(2, { language: 'en-GB', likes: null }),
    });
    cache.videos.set(videoId(4), { fetchedAt: at, found: false });
    cache.channels.set(channelId(1), {
      fetchedAt: at,
      found: true,
      item: apiChannel(1, { subscribers: null }),
    });
    cache.categories.set('23', { fetchedAt: at, found: true, item: apiCategory('23', 'Humour') });
    const fields = apiFields(data.videos, data.channels, cache, 'Europe/Paris');
    expect(fields.categories).toEqual([
      { id: '20', name: null },
      { id: '23', name: 'Humour' },
    ]);
    expect(fields.topics.map((topic) => topic.id)).toEqual(['Entertainment', 'Humour', 'Video_game_culture']);
    const [v1, v2, v3, v4] = fields.videos;
    expect(v1?.api).toEqual({
      found: true,
      // 23:30 UTC is the next day in Paris.
      fetchedDay: '2026-12-08',
      views: 1000,
      likes: 10,
      category: 1,
      topics: [0, 1],
      language: 'fr',
    });
    expect(v2?.api).toMatchObject({ language: 'en', likes: null, category: 0 });
    expect(v3?.api).toBeNull();
    expect(v4?.api).toEqual({ found: false, fetchedDay: '2026-12-08' });
    expect(fields.channels[0]?.api).toMatchObject({
      subscribers: null,
      hiddenSubscribers: true,
      videoCount: 100,
    });
    expect(fields.channels[1]?.api).toBeNull();
    expect(fields.report).toEqual({
      videos: { found: 2, missing: 1, pending: 0 },
      channels: { found: 1, missing: 0, pending: 1 },
      categories: { found: 1, missing: 0, pending: 1 },
      fetchedFrom: '2026-12-08',
      fetchedTo: '2026-12-08',
    });
  });
});

/** A world of 120 videos and 3 channels; video 120 deleted since; videos 1 to 3 and 120 gone in the backup. */
function bigBackup() {
  const videos = Array.from({ length: 120 }, (_, i) => {
    const n = i + 1;
    return n <= 3 ? video(n, null) : video(n, (n % 3) + 1);
  });
  return {
    channels: [channel(1), channel(2), channel(3)],
    videos,
    watchEvents: videos.map((_, i) => watch(i + 1, '2025-05-05T10:00:00.000Z')),
  };
}

function bigWorld(): FakeWorld {
  return {
    videos: Array.from({ length: 119 }, (_, i) =>
      apiVideo(i + 1, { channel: ((i + 1) % 3) + 1, category: i % 2 === 0 ? '20' : '24' }),
    ),
    channels: [apiChannel(1), apiChannel(2, { subscribers: null })],
    categories: [apiCategory('20', 'Jeux vidéo'), apiCategory('24', 'Divertissement')],
  };
}

function setup(tables = bigBackup()) {
  const root = mkdtempSync(join(tmpdir(), 'yohida-api-'));
  const backups = join(root, 'YT-Historian');
  mkdirSync(backups);
  writeFileSync(
    join(backups, 'a.yth-backup.json.gz'),
    gzipJson(backupDocument(tables, { createdAt: '2026-12-07T10:00:00.000Z' })),
  );
  const datasetPath = join(root, 'data', 'dataset.json');
  const cacheDir = join(root, 'data', 'api-cache');
  const run = (api: Partial<IngestApiOptions> & Pick<IngestApiOptions, 'fetch'>, now = NOW, force = false) =>
    ingest({
      backupFolder: backups,
      datasetPath,
      builder: BUILDER,
      now: () => now,
      force,
      api: { key: FAKE_KEY, budget: 2000, calls: true, sleep: noSleep, ...api },
    });
  return { root, datasetPath, cacheDir, run };
}

/** Every file the preparation wrote, as text. */
function outputs(root: string): string[] {
  const texts: string[] = [];
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (!entry.name.endsWith('.gz')) texts.push(readFileSync(path, 'utf8'));
    }
  };
  walk(join(root, 'data'));
  return texts;
}

describe('enrichment through the cache', () => {
  it('asks each video and channel once, keeps those the API does not know, and spends 0 unit the next time', async () => {
    const context = setup();
    const api = fakeApi(bigWorld());
    const first = await context.run({ fetch: api.fetch });
    expect(first.status).toBe('written');
    // 116 videos not gone (120 − 4 gone… video 120 is not gone in the backup: 117) → 3 calls; 3 channels → 1;
    // categories → 1.
    const byResource = (resource: string) => api.calls.filter((call) => call.resource === resource);
    expect(byResource('videos').flatMap((call) => call.ids)).toHaveLength(117);
    expect(byResource('videos').every((call) => call.ids.length <= 50)).toBe(true);
    expect(byResource('videos').flatMap((call) => call.ids)).not.toContain(videoId(1));
    expect(byResource('channels')).toHaveLength(1);
    expect(byResource('videoCategories')).toHaveLength(1);
    expect(byResource('videoCategories')[0]?.ids).toEqual(['20', '24']);
    expect(api.calls).toHaveLength(5);
    expect(first.api.run?.units).toBe(5);
    expect(first.api.run?.videos).toEqual({ asked: 117, found: 116, missing: 1 });
    expect(first.api.run?.channels).toEqual({ asked: 3, found: 2, missing: 1 });
    expect(first.api.pending).toEqual({ videos: 0, channels: 0, categories: 0, units: 0 });
    expect(readQuota(context.cacheDir, NOW.getTime())).toMatchObject({ day: '2026-12-07', units: 5 });

    const cache = readApiCache(context.cacheDir);
    expect(cache.videos.get(videoId(120))).toEqual({ fetchedAt: NOW.toISOString(), found: false });
    expect(cache.channels.get(channelId(3))?.found).toBe(false);
    const kept = cache.videos.get(videoId(4));
    expect(kept?.found && kept.item.snippet).toMatchObject({ categoryId: '24' });
    // The long texts are not kept (D-79).
    expect(JSON.stringify(kept)).not.toMatch(/description|thumbnails|localized/);

    const dataset = decodeDataset(readFileSync(context.datasetPath, 'utf8'));
    expect(dataset.sources.apiCache?.sha256).toBe(apiCacheFingerprint(context.cacheDir));
    expect(dataset.report.api.videos).toEqual({ found: 116, missing: 1, pending: 0 });
    expect(dataset.categories.map((category) => category.name)).toEqual(['Jeux vidéo', 'Divertissement']);
    expect(dataset.videos.find((v) => v.id === videoId(1))?.api).toBeNull();

    // Second run: nothing changed, nothing asked.
    const again = fakeApi(bigWorld());
    const second = await context.run({ fetch: again.fetch });
    expect(second.status).toBe('unchanged');
    expect(again.calls).toHaveLength(0);
    expect(ingestReportText(second, 'data/dataset.json')).toContain('rien de nouveau à demander (0 unité)');

    // Even a forced rebuild asks nothing: everything is in the cache, absences included.
    const forced = await context.run({ fetch: again.fetch }, NOW, true);
    expect(forced.status).toBe('written');
    expect(again.calls).toHaveLength(0);
  });

  it('asks only the new ids of a newer backup', async () => {
    const context = setup();
    await context.run({ fetch: fakeApi(bigWorld()).fetch });
    const tables = bigBackup();
    tables.videos.push(video(121, 1));
    tables.watchEvents.push(watch(121, '2025-06-06T10:00:00.000Z'));
    writeFileSync(
      join(context.root, 'YT-Historian', 'b.yth-backup.json.gz'),
      gzipJson(backupDocument(tables, { createdAt: '2026-12-08T10:00:00.000Z' })),
    );
    const world = bigWorld();
    world.videos?.push(apiVideo(121, { channel: 1, category: '20' }));
    const api = fakeApi(world);
    const result = await context.run({ fetch: api.fetch });
    expect(api.calls.map((call) => [call.resource, call.ids])).toEqual([['videos', [videoId(121)]]]);
    expect(result.api.run?.units).toBe(1);
  });

  it('stops at the budget, keeps what it received, and goes on the next quota day', async () => {
    const context = setup();
    const api = fakeApi(bigWorld());
    const first = await context.run({ fetch: api.fetch, budget: 2, concurrency: 1 });
    expect(api.calls).toHaveLength(2);
    expect(first.api.run?.stop?.kind).toBe('budget');
    expect(first.api.pending.videos).toBe(17);
    expect(first.api.pending.channels).toBe(3);
    expect(ingestReportText(first, 'data/dataset.json')).toMatch(/Budget du jour atteint \(2 unités\)/);
    expect(readApiCache(context.cacheDir).videos.size).toBe(100);

    // Same quota day: nothing asked, nothing rebuilt.
    const same = fakeApi(bigWorld());
    const blocked = await context.run({ fetch: same.fetch, budget: 2 });
    expect(blocked.status).toBe('unchanged');
    expect(same.calls).toHaveLength(0);
    expect(ingestReportText(blocked, 'data/dataset.json')).toContain('budget du jour atteint, aucun appel');

    // The next quota day (after midnight in Los Angeles): the rest.
    const next = fakeApi(bigWorld());
    const later = await context.run({ fetch: next.fetch, budget: 2 }, new Date('2026-12-08T09:00:00.000Z'));
    expect(later.status).toBe('written');
    expect(next.calls.map((call) => call.resource)).toEqual(['videos', 'channels']);
    expect(later.api.run?.stop?.kind).toBe('budget');
    expect(later.api.pending).toMatchObject({ videos: 0, channels: 0, categories: 2 });
    expect(readQuota(context.cacheDir, Date.parse('2026-12-08T09:00:00.000Z')).units).toBe(2);
  });

  it('stops on an exhausted quota and asks nothing more that quota day', async () => {
    const context = setup();
    const api = fakeApi(bigWorld(), [{ at: 2, status: 403, body: apiErrorBody(403, 'quotaExceeded') }]);
    const first = await context.run({ fetch: api.fetch, concurrency: 1 });
    expect(first.status).toBe('written');
    expect(first.api.run?.stop?.kind).toBe('quota');
    expect(api.calls).toHaveLength(2);
    expect(readQuota(context.cacheDir, NOW.getTime())).toMatchObject({ units: 2, exhausted: true });
    expect(readApiCache(context.cacheDir).videos.size).toBe(50);
    expect(ingestReportText(first, 'data/dataset.json')).toMatch(/Quota quotidien de la Data API épuisé/);

    const again = fakeApi(bigWorld());
    const second = await context.run({ fetch: again.fetch });
    expect(second.status).toBe('unchanged');
    expect(again.calls).toHaveLength(0);
    expect(ingestReportText(second, 'data/dataset.json')).toContain('quota du jour épuisé, aucun appel');
  });

  it('stops on a refused key, keeping the cache, with a message in French', async () => {
    const context = setup();
    const api = fakeApi(bigWorld(), [{ at: 3, status: 400, body: apiErrorBody(400, 'keyInvalid') }]);
    const result = await context.run({ fetch: api.fetch, concurrency: 1 });
    expect(result.api.run?.stop).toMatchObject({ kind: 'key' });
    expect(api.calls).toHaveLength(3);
    expect(readApiCache(context.cacheDir).videos.size).toBe(100);
    expect(ingestReportText(result, 'data/dataset.json')).toContain('Clé d’API invalide');
  });

  it('keeps the key out of the dataset, the cache, the quota, the report and the errors', async () => {
    const context = setup();
    const api = fakeApi(bigWorld(), [
      { at: 1, network: true },
      { at: 4, status: 400, body: apiErrorBody(400, 'invalidParameter', `echo ${FAKE_KEY}`) },
    ]);
    const result = await context.run({ fetch: api.fetch, concurrency: 1 });
    expect(result.api.run?.stop?.kind).toBe('unexpected');
    const texts = [
      ...outputs(context.root),
      ingestReportText(result, 'data/dataset.json'),
      JSON.stringify(result),
    ];
    expect(texts.length).toBeGreaterThanOrEqual(4);
    for (const text of texts) expect(text).not.toContain(FAKE_KEY);
    for (const call of api.calls) expect(call.url).not.toContain(FAKE_KEY);
  });
});

describe('preparation without key, or without calls', () => {
  it('works without key, asks nothing, says so and how many units the API would take', async () => {
    const context = setup();
    const api = fakeApi(bigWorld());
    const result = await context.run({ fetch: api.fetch, key: null });
    expect(result.status).toBe('written');
    expect(api.calls).toHaveLength(0);
    expect(existsSync(context.cacheDir)).toBe(false);
    const text = ingestReportText(result, 'data/dataset.json');
    expect(text).toContain('pas de clé (YOUTUBE_API_KEY dans .env');
    expect(text).toContain('à demander : 117 vidéo(s), 3 chaîne(s), environ 5 unité(s)');
    const dataset = decodeDataset(readFileSync(context.datasetPath, 'utf8'));
    expect(dataset.sources.apiCache).toBeNull();
    expect(dataset.videos.every((v) => v.api === null)).toBe(true);
    expect(dataset.categories).toEqual([]);

    // Still without key: nothing to rebuild.
    expect((await context.run({ fetch: api.fetch, key: null })).status).toBe('unchanged');
  });

  it('reads the cache but asks nothing with --no-api', async () => {
    const context = setup();
    await context.run({ fetch: fakeApi(bigWorld()).fetch, budget: 2, concurrency: 1 });
    const api = fakeApi(bigWorld());
    const result = await context.run({ fetch: api.fetch, calls: false }, NOW, true);
    expect(api.calls).toHaveLength(0);
    expect(result.status === 'written' && result.report.api.videos.found).toBe(100);
    expect(ingestReportText(result, 'data/dataset.json')).toContain('aucun appel (--no-api)');
    // Without any key either (.env is not read with --no-api), the report says --no-api, not the missing key.
    const keyless = await context.run({ fetch: api.fetch, key: null, calls: false }, NOW, true);
    expect(ingestReportText(keyless, 'data/dataset.json')).toContain('aucun appel (--no-api)');
    expect(api.calls).toHaveLength(0);
  });
});

describe('plan and estimate', () => {
  it('counts one unit per 50 ids, and one for the categories of new videos', () => {
    const cache = emptyApiCache();
    const plan = apiPlan(
      Array.from({ length: 51 }, (_, i) => videoId(i + 1)),
      [channelId(1)],
      cache,
    );
    expect(estimateUnits(plan, cache)).toBe(2 + 1 + 1);
    expect(estimateUnits({ videos: [], channels: [] }, cache)).toBe(0);
  });

  it('does not ask again for what the cache knows, found or not', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'yohida-enrich-'));
    const cache = emptyApiCache();
    cache.videos.set(videoId(1), { fetchedAt: NOW.toISOString(), found: false });
    const plan = apiPlan([videoId(1), videoId(2)], [], cache);
    expect(plan.videos).toEqual([videoId(2)]);
    const api = fakeApi({ videos: [apiVideo(2)], categories: [apiCategory('20', 'Jeux vidéo')] });
    const outcome = await enrich({
      key: FAKE_KEY,
      budget: 10,
      fetch: api.fetch,
      sleep: noSleep,
      cacheDir: dir,
      cache,
      plan,
      now: () => NOW,
    });
    expect(outcome.units).toBe(2);
    expect(api.calls.flatMap((call) => call.ids)).toEqual([videoId(2), '20']);
  });
});
