/**
 * Minimal YouTube Data API v3 client (read-only, API key, no OAuth; docs/01-ARCHITECTURE.md §5.2, §6.4, D-29):
 * `videos.list`, `channels.list` (up to 50 ids, 1 quota unit per call) and `videoCategories.list` (1 unit), and
 * nothing else: any other method is refused.
 *
 * Copied from YT-Historian, `src/core/data-api.ts` at commit `fc9ade9` (D-26), and adapted (04-SOURCES §5):
 * - the parts YT-HD needs (`statistics`, `topicDetails`) and `videoCategories.list` with French names (`hl=fr`);
 * - the key travels in the `X-Goog-Api-Key` header, never in the URL: no URL, error or log can contain it (D-77);
 * - Node's `fetch`, injected (the tests answer with synthetic responses, never the network).
 *
 * Answers are validated by zod (loose: the cache keeps the raw items, §6.4); errors are classified so that the
 * caller stops cleanly on an exhausted quota or a refused key. The quota day (midnight, Pacific time) is at the
 * end.
 */
import { z } from 'zod';

export const DATA_API_BASE = 'https://www.googleapis.com/youtube/v3';
/** Maximum number of ids per `videos.list` / `channels.list` call. */
export const DATA_API_BATCH = 50;
/** The quota of a Google Cloud project, per quota day. */
export const DATA_API_DAILY_QUOTA = 10_000;

/** The only methods the client calls (01 §5.2). */
export const DATA_API_RESOURCES = ['videos', 'channels', 'videoCategories'] as const;
export type DataApiResource = (typeof DATA_API_RESOURCES)[number];

/** The parts asked once and for all (the cost does not depend on them, 01 §6.4). */
export const VIDEO_PARTS = 'snippet,contentDetails,statistics,topicDetails';
export const CHANNEL_PARTS = 'snippet,statistics,topicDetails';

/** A Data API key: what Google issues ("AIza…", 39 characters), with some leeway. */
export const ApiKeySchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_-]{20,100}$/);

/** A count of the API: a decimal string (uint64 in JSON). */
const CountString = z.string().regex(/^\d+$/);
const TopicDetails = z.looseObject({ topicCategories: z.array(z.string()).optional() }).optional();

export const ApiVideoSchema = z.looseObject({
  id: z.string(),
  snippet: z
    .looseObject({
      title: z.string().optional(),
      channelId: z.string().optional(),
      publishedAt: z.string().optional(),
      categoryId: z.string().optional(),
      defaultLanguage: z.string().optional(),
      defaultAudioLanguage: z.string().optional(),
      liveBroadcastContent: z.string().optional(),
    })
    .optional(),
  contentDetails: z.looseObject({ duration: z.string().optional() }).optional(),
  statistics: z
    .looseObject({
      viewCount: CountString.optional(),
      likeCount: CountString.optional(),
      commentCount: CountString.optional(),
    })
    .optional(),
  topicDetails: TopicDetails,
});
export type ApiVideo = z.infer<typeof ApiVideoSchema>;

export const ApiChannelSchema = z.looseObject({
  id: z.string(),
  snippet: z
    .looseObject({
      title: z.string().optional(),
      country: z.string().optional(),
    })
    .optional(),
  statistics: z
    .looseObject({
      viewCount: CountString.optional(),
      subscriberCount: CountString.optional(),
      hiddenSubscriberCount: z.boolean().optional(),
      videoCount: CountString.optional(),
    })
    .optional(),
  topicDetails: TopicDetails,
});
export type ApiChannel = z.infer<typeof ApiChannelSchema>;

export const ApiCategorySchema = z.looseObject({
  id: z.string(),
  snippet: z.looseObject({ title: z.string().optional() }).optional(),
});
export type ApiCategory = z.infer<typeof ApiCategorySchema>;

const listOf = <T extends z.ZodType>(item: T) =>
  z.looseObject({ kind: z.string().optional(), items: z.array(item).default([]) });
const VideoListSchema = listOf(ApiVideoSchema);
const ChannelListSchema = listOf(ApiChannelSchema);
const CategoryListSchema = listOf(ApiCategorySchema);

const ApiErrorBodySchema = z.looseObject({
  error: z.looseObject({
    code: z.number().optional(),
    message: z.string().optional(),
    status: z.string().optional(),
    errors: z.array(z.looseObject({ reason: z.string().optional() })).optional(),
    details: z.array(z.looseObject({ reason: z.string().optional() })).optional(),
  }),
});

/**
 * - `quota`: daily quota exhausted, stop until the reset (midnight, Pacific time);
 * - `key`: invalid or restricted key, API not enabled: nothing works until the key is fixed;
 * - `transient`: network error, 5xx or rate limit, still failing after the retries;
 * - `unexpected`: anything else (another 4xx, or an answer not recognised).
 */
export type DataApiErrorKind = 'quota' | 'key' | 'transient' | 'unexpected';

export class DataApiError extends Error {
  override name = 'DataApiError';
  readonly kind: DataApiErrorKind;
  readonly status: number | null;
  readonly reason: string | null;
  constructor(
    kind: DataApiErrorKind,
    message: string,
    status: number | null = null,
    reason: string | null = null,
  ) {
    super(message);
    this.kind = kind;
    this.status = status;
    this.reason = reason;
  }
}

/** Reason of a DataApiError for an answer whose shape is not the expected one. */
export const UNRECOGNISED_RESPONSE = 'unrecognised_response';

const QUOTA_REASONS = new Set(['quotaExceeded', 'dailyLimitExceeded']);
const RATE_REASONS = new Set(['rateLimitExceeded', 'userRateLimitExceeded', 'RATE_LIMIT_EXCEEDED']);
const NOT_ENABLED =
  "L'API « YouTube Data API v3 » n'est pas activée pour le projet de cette clé (console Google Cloud → API et services → Bibliothèque).";
const INVALID = 'Clé d’API invalide : vérifier YOUTUBE_API_KEY dans .env.';
const KEY_MESSAGES: Record<string, string> = {
  keyInvalid: INVALID,
  API_KEY_INVALID: INVALID,
  keyExpired: 'Clé d’API expirée : en créer une nouvelle (README).',
  accessNotConfigured: NOT_ENABLED,
  SERVICE_DISABLED: NOT_ENABLED,
  API_KEY_SERVICE_BLOCKED: 'Cette clé est restreinte à d’autres API : autoriser « YouTube Data API v3 ».',
  ipRefererBlocked:
    'Restriction de la clé (référent ou adresse IP) : choisir « Aucune » comme restriction d’application.',
  API_KEY_HTTP_REFERRER_BLOCKED:
    'Restriction de la clé (référent HTTP) : choisir « Aucune » comme restriction d’application.',
  API_KEY_IP_ADDRESS_BLOCKED:
    'Restriction de la clé (adresse IP) : choisir « Aucune » comme restriction d’application.',
  forbidden: 'Accès refusé par l’API (clé ou projet).',
};

/**
 * Classifies an HTTP error answer of the Data API. The message never repeats the API's own message (which could
 * one day quote what was sent): only fixed French texts, the status and the reason code.
 */
export function classifyApiError(status: number, body: unknown): DataApiError {
  const parsed = ApiErrorBodySchema.safeParse(body);
  const error = parsed.success ? parsed.data.error : undefined;
  const reasons = [
    ...(error?.errors ?? []).map((entry) => entry.reason),
    ...(error?.details ?? []).map((entry) => entry.reason),
  ].filter((reason): reason is string => typeof reason === 'string');
  const reason = reasons[0] ?? error?.status ?? null;

  if (reasons.some((r) => QUOTA_REASONS.has(r))) {
    return new DataApiError('quota', 'Quota quotidien de la Data API épuisé.', status, 'quotaExceeded');
  }
  if (status === 429 || status >= 500 || reasons.some((r) => RATE_REASONS.has(r))) {
    return new DataApiError('transient', `Data API indisponible (HTTP ${status}).`, status, reason);
  }
  const keyReason = reasons.find((r) => r in KEY_MESSAGES);
  if (keyReason !== undefined) {
    return new DataApiError('key', KEY_MESSAGES[keyReason] ?? INVALID, status, keyReason);
  }
  if (status === 400 && /api key/i.test(error?.message ?? '')) {
    return new DataApiError('key', INVALID, status, reason);
  }
  if (status === 401 || status === 403) {
    return new DataApiError('key', `Accès refusé par la Data API (HTTP ${status}).`, status, reason);
  }
  return new DataApiError(
    'unexpected',
    `Réponse inattendue de la Data API (HTTP ${status}).`,
    status,
    reason,
  );
}

export type FetchLike = (
  url: string,
  init: { headers: Record<string, string> },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export type DataApiClientOptions = {
  apiKey: string;
  fetch: FetchLike;
  /** Called before every call (a quota unit, retries included); throws to refuse it (daily budget). */
  beforeCall?: () => void;
  /** Retries after a transient error (network, 5xx, rate limit). */
  retries?: number;
  /** Delay before retry n (1-based). */
  backoffMs?: (attempt: number) => number;
  sleep: (ms: number) => Promise<void>;
};

export class DataApiClient {
  /** Quota units consumed by this client (1 per call, failed ones and retries included). */
  units = 0;
  readonly #options: DataApiClientOptions;

  constructor(options: DataApiClientOptions) {
    this.#options = options;
  }

  async videos(ids: readonly string[]): Promise<ApiVideo[]> {
    // maxResults cannot be combined with `id` on videos.list: up to 50 ids are answered anyway.
    const body = await this.#get('videos', { part: VIDEO_PARTS, id: ids.join(',') });
    return this.#parse(VideoListSchema, body).items;
  }

  async channels(ids: readonly string[]): Promise<ApiChannel[]> {
    const body = await this.#get('channels', {
      part: CHANNEL_PARTS,
      id: ids.join(','),
      maxResults: String(DATA_API_BATCH),
    });
    return this.#parse(ChannelListSchema, body).items;
  }

  /** Names of the categories, in French. */
  async categories(ids: readonly string[]): Promise<ApiCategory[]> {
    const body = await this.#get('videoCategories', { part: 'snippet', id: ids.join(','), hl: 'fr' });
    return this.#parse(CategoryListSchema, body).items;
  }

  #parse<T extends z.ZodType>(schema: T, body: unknown): z.infer<T> {
    const result = schema.safeParse(body);
    if (!result.success) {
      throw new DataApiError(
        'unexpected',
        'Réponse de la Data API non reconnue.',
        200,
        UNRECOGNISED_RESPONSE,
      );
    }
    return result.data;
  }

  async #get(resource: DataApiResource, params: Record<string, string>): Promise<unknown> {
    if (!(DATA_API_RESOURCES as readonly string[]).includes(resource)) {
      throw new DataApiError('unexpected', `Méthode de la Data API refusée : ${String(resource)}.`);
    }
    const { apiKey, fetch, beforeCall, sleep } = this.#options;
    const retries = this.#options.retries ?? 3;
    const backoffMs = this.#options.backoffMs ?? ((attempt: number) => 1000 * 2 ** (attempt - 1));
    // The key is in a header: the URL never contains it (D-77).
    const url = `${DATA_API_BASE}/${resource}?${new URLSearchParams(params)}`;
    const headers = { accept: 'application/json', 'x-goog-api-key': apiKey };
    for (let attempt = 0; ; attempt++) {
      let failure: DataApiError;
      beforeCall?.();
      this.units++;
      try {
        const response = await fetch(url, { headers });
        const body: unknown = await response.json().catch(() => null);
        if (response.ok) return body;
        failure = classifyApiError(response.status, body);
      } catch {
        // Network failure: never forward the error itself (it could carry the request).
        failure = new DataApiError('transient', 'Data API injoignable (réseau).');
      }
      if (failure.kind !== 'transient' || attempt >= retries) throw failure;
      await sleep(backoffMs(attempt + 1));
    }
  }
}

// ---------------------------------------------------------------------- quota day (midnight, Pacific time)

const PACIFIC = 'America/Los_Angeles';
const pacificFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: PACIFIC,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

function pacificParts(ms: number): { y: number; m: number; d: number; h: number } {
  const parts = Object.fromEntries(pacificFormat.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  return { y: Number(parts.year), m: Number(parts.month), d: Number(parts.day), h: Number(parts.hour) };
}

/** UTC instant of 00:00 in Los Angeles on the given calendar day (UTC−8 in winter, UTC−7 in summer). */
function pacificMidnight(y: number, m: number, d: number): number {
  for (const offsetH of [8, 7]) {
    const candidate = Date.UTC(y, m - 1, d, offsetH);
    if (pacificParts(candidate).h === 0) return candidate;
  }
  return Date.UTC(y, m - 1, d, 8);
}

const pad = (value: number) => String(value).padStart(2, '0');

/** Quota day ('YYYY-MM-DD' in Los Angeles) of an instant: the Data API quota resets at its midnight. */
export function quotaDay(nowMs: number): string {
  const { y, m, d } = pacificParts(nowMs);
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Next quota reset after `nowMs` (ISO instant). */
export function nextQuotaReset(nowMs: number): string {
  const { y, m, d } = pacificParts(nowMs);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return new Date(
    pacificMidnight(next.getUTCFullYear(), next.getUTCMonth() + 1, next.getUTCDate()),
  ).toISOString();
}
