/**
 * Row schemas of a YT-Historian backup (docs/01-ARCHITECTURE.md §6.1).
 *
 * Copied from YT-Historian `src/core/model.ts`, commit 6555a40 (14/12/2026), not imported (D-26,
 * docs/04-SOURCES.md §5). Adaptations: `VideoStateRowSchema` left out (derived state, never in a backup);
 * otherwise unchanged, so that a file the extension writes validates here exactly as it does there. Every table
 * keeps its schema, read tables or not: the whole file is validated before anything is used.
 *
 * Conventions: ISO 8601 UTC instants ('2026-11-26T20:15:00.000Z'), day dates 'YYYY-MM-DD', `null` for an
 * unknown value (never a missing property).
 */
import { z } from 'zod';

/** A YouTube video id: 11 characters from the URL-safe base64 alphabet. */
export const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;
/** A YouTube channel id: 'UC' followed by 22 URL-safe base64 characters. */
export const CHANNEL_ID_RE = /^UC[A-Za-z0-9_-]{22}$/;
/** Day-precision date, as used by history sections ('YYYY-MM-DD'). */
export const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export const VideoIdSchema = z.string().regex(VIDEO_ID_RE, 'invalid YouTube video id');
export const ChannelIdSchema = z.string().regex(CHANNEL_ID_RE, 'invalid YouTube channel id');
/** ISO 8601 instant, e.g. '2026-11-26T20:15:00.000Z'. */
export const IsoDateTimeSchema = z.iso.datetime({ offset: true });
/** 'YYYY-MM-DD'. */
export const DaySchema = z.iso.date();
export const PercentSchema = z.number().min(0).max(100);
/** Longest "Remove from watch history" token accepted (the real ones are a few hundred characters). */
export const MAX_TOKEN_LENGTH = 4096;

/** Kinds of video. No 'short': Shorts are out of scope (D-02), neither migrated nor collected. */
export const VIDEO_KINDS = ['video', 'live', 'music', 'unknown'] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

export const AVAILABILITIES = ['unknown', 'available', 'unavailable'] as const;
export type Availability = (typeof AVAILABILITIES)[number];

/** Source of the metadata of a video (priority: data_api > scrape/tracker > takeout). */
export const META_SOURCES = ['takeout', 'history_scrape', 'watch_tracker', 'data_api'] as const;
export type MetaSource = (typeof META_SOURCES)[number];

/**
 * 'takeout', 'portability' and 'app' (the v1 player) only come from the v1 migration. 'my_activity' (D-78): the
 * exact instant that Google's "My Activity" page gives to a viewing the history sync knows by its day only.
 */
export const WATCH_EVENT_SOURCES = [
  'takeout',
  'portability',
  'history_scrape',
  'watch_tracker',
  'app',
  'my_activity',
] as const;
export type WatchEventSource = (typeof WATCH_EVENT_SOURCES)[number];

/** Devices of a "My Activity" entry ("Web", "Android"…), as Google names them (D-78). */
export const MAX_DEVICES = 5;
export const DeviceSchema = z.string().min(1).max(40);

export const WATCH_PRECISIONS = ['exact', 'day'] as const;
export type WatchPrecision = (typeof WATCH_PRECISIONS)[number];

/** 'app' (the v1 player) and 'manual' only come from the v1 migration. */
export const PROGRESS_SOURCES = ['history_scrape', 'watch_tracker', 'app', 'manual'] as const;
export type ProgressSource = (typeof PROGRESS_SOURCES)[number];

export const SYNC_RUN_KINDS = [
  'takeout_import',
  'portability_import',
  'history_full',
  'history_incremental',
  'enrich',
  /** Reads of Google's "My Activity" page (D-78): after each history sync, the whole of it after a full one. */
  'activity_incremental',
  'activity_full',
] as const;
export type SyncRunKind = (typeof SYNC_RUN_KINDS)[number];

export const SYNC_RUN_STATUSES = ['running', 'ok', 'error', 'aborted'] as const;
export type SyncRunStatus = (typeof SYNC_RUN_STATUSES)[number];

const nullable = <T extends z.ZodType>(schema: T) => schema.nullable();

export const ChannelRowSchema = z.strictObject({
  channelId: ChannelIdSchema,
  name: nullable(z.string()),
  avatarUrl: nullable(z.string()),
  /** Last Data API pass. */
  enrichedAt: nullable(IsoDateTimeSchema),
});
export type ChannelRow = z.infer<typeof ChannelRowSchema>;

export const VideoRowSchema = z.strictObject({
  videoId: VideoIdSchema,
  title: nullable(z.string()),
  channelId: nullable(ChannelIdSchema),
  /** Denormalised name (Takeout, scrape) used until the channel row has one. */
  channelName: nullable(z.string()),
  durationS: nullable(z.number().nonnegative()),
  publishedAt: nullable(IsoDateTimeSchema),
  kind: z.enum(VIDEO_KINDS),
  availability: z.enum(AVAILABILITIES),
  metaSource: nullable(z.enum(META_SOURCES)),
  /** Last Data API pass. */
  enrichedAt: nullable(IsoDateTimeSchema),
  createdAt: IsoDateTimeSchema,
  updatedAt: IsoDateTimeSchema,
});
export type VideoRow = z.infer<typeof VideoRowSchema>;

/**
 * One viewing: an exact instant (Takeout, tracker, My Activity) or the day of a history section (precision
 * 'day'). Schema version 4 (D-79): `devices`, the devices "My Activity" names for its entry, and `historyDay`,
 * the day of the history sync that a 'my_activity' viewing dates (its local day, or its UTC day when YouTube
 * filed it there, D-76); both null for any other source.
 */
export const WatchEventRowSchema = z
  .strictObject({
    id: z.number().int().positive(),
    videoId: VideoIdSchema,
    watchedAt: z.string(),
    precision: z.enum(WATCH_PRECISIONS),
    source: z.enum(WATCH_EVENT_SOURCES),
    devices: nullable(z.array(DeviceSchema).min(1).max(MAX_DEVICES)),
    historyDay: nullable(DaySchema),
  })
  .refine(
    (event) =>
      event.precision === 'day'
        ? DaySchema.safeParse(event.watchedAt).success
        : IsoDateTimeSchema.safeParse(event.watchedAt).success,
    { path: ['watchedAt'], message: 'watchedAt does not match its precision' },
  )
  .refine((event) => (event.source === 'my_activity') === (event.historyDay !== null), {
    path: ['historyDay'],
    message: 'historyDay is set for a my_activity viewing, and only for one',
  });
export type WatchEventRow = z.infer<typeof WatchEventRowSchema>;

/**
 * A progress observation. A row is added only when the value differs from the last observation of the same
 * source (rules of the extension's src/db/ingest.ts); otherwise `confirmedAt` moves.
 */
export const ProgressObservationRowSchema = z.strictObject({
  id: z.number().int().positive(),
  videoId: VideoIdSchema,
  observedAt: IsoDateTimeSchema,
  /** Last time the same value was seen again. */
  confirmedAt: IsoDateTimeSchema,
  /** YouTube's bar: an integer, never under 10 (D-29 of the v1); null = no bar. */
  percent: nullable(PercentSchema),
  /** Known for the players (tracker, v1 app). */
  positionS: nullable(z.number().nonnegative()),
  durationS: nullable(z.number().nonnegative()),
  source: z.enum(PROGRESS_SOURCES),
  syncRunId: nullable(z.number().int().positive()),
});
export type ProgressObservationRow = z.infer<typeof ProgressObservationRowSchema>;

/**
 * A video removed from the YouTube history by the extension: one row per video, its last removal. Left out of
 * the feed while `restoredAt` is null; a later viewing sets `restoredAt`.
 */
export const RemovalRowSchema = z.strictObject({
  videoId: VideoIdSchema,
  removedAt: IsoDateTimeSchema,
  entriesRemoved: z.number().int().positive(),
  restoredAt: nullable(IsoDateTimeSchema),
});
export type RemovalRow = z.infer<typeof RemovalRowSchema>;

/**
 * The "Remove from watch history" token read in an entry of the video by the sync (the latest wins). Validated
 * with the rest of the file, never copied into any output of YT-HD (01 §6.1).
 */
export const RemovalTokenRowSchema = z.strictObject({
  videoId: VideoIdSchema,
  token: z.string().min(1).max(MAX_TOKEN_LENGTH),
  capturedAt: IsoDateTimeSchema,
});
export type RemovalTokenRow = z.infer<typeof RemovalTokenRowSchema>;

/**
 * How a removal found its token (P4, v1 D-73), in the order they are tried: the token stored by a sync, the
 * history search by title, the walk of the history page after page.
 */
export const REMOVAL_METHODS = ['stored_token', 'search', 'walk'] as const;
export type RemovalMethod = (typeof REMOVAL_METHODS)[number];

/** Why a removal did not remove the video. */
export const REMOVAL_FAILURES = [
  /** The video is not in the database. */
  'not_in_library',
  /** Neither the search nor the walk found an entry of the video (already removed?). */
  'not_found',
  /** In a batch, not found without walking the history: the walk is for a video removed alone (D-63). */
  'walk_skipped',
  /** An entry of the video without its own "Remove" token. */
  'no_token',
  /** Not signed in to YouTube in the tab. */
  'not_logged_in',
  /** HTTP status other than 200. */
  'http',
  /** HTTP 200 but `feedbackResponses[0].isProcessed` is not true. */
  'not_processed',
  /** A page of the search or of the walk not recognised. */
  'page_parse',
  /** No answer (network, timeout, page configuration missing, answer too large). */
  'network',
  /** Refused by the guard (never expected). */
  'guard',
  /** The YouTube tab was closed or reloaded. */
  'tab_closed',
] as const;
export type RemovalFailure = (typeof REMOVAL_FAILURES)[number];

/**
 * One attempt to remove a video from the YouTube history (P4, schema version 2): its outcome, how its token was
 * found and why it failed. Never a title nor a token.
 */
export const RemovalAttemptRowSchema = z.strictObject({
  id: z.number().int().positive(),
  videoId: VideoIdSchema,
  /** End of the attempt. */
  at: IsoDateTimeSchema,
  /** Videos of the batch the attempt belonged to (1: alone). */
  batchSize: z.number().int().positive(),
  outcome: z.enum(['removed', 'failed']),
  /** The method that removed the video, or the last one tried; null when none was tried. */
  method: nullable(z.enum(REMOVAL_METHODS)),
  /** Methods tried, in order. */
  methods: z.array(z.enum(REMOVAL_METHODS)).max(REMOVAL_METHODS.length),
  code: nullable(z.enum(REMOVAL_FAILURES)),
  /** HTTP status of the failing answer, when there was one. */
  httpStatus: nullable(z.number().int()),
  /** Technical detail of a failure (no title, id or token). */
  detail: nullable(z.string().max(300)),
  /** Entries of the video seen on the page whose token removed it (1 for a stored token: at least one). */
  entriesRemoved: nullable(z.number().int().positive()),
  /** `browse` pages read (search and walk). */
  pagesRead: z.number().int().nonnegative(),
  /** `feedback` calls sent for this video. */
  feedbackCalls: z.number().int().nonnegative(),
  durationMs: z.number().int().nonnegative(),
});
export type RemovalAttemptRow = z.infer<typeof RemovalAttemptRowSchema>;

export const SyncRunRowSchema = z.strictObject({
  id: z.number().int().positive(),
  kind: z.enum(SYNC_RUN_KINDS),
  startedAt: IsoDateTimeSchema,
  finishedAt: nullable(IsoDateTimeSchema),
  status: z.enum(SYNC_RUN_STATUSES),
  /** Free-form statistics ({pages, items, newVideos, changedProgress, client: {…}}). */
  stats: nullable(z.record(z.string(), z.unknown())),
  error: nullable(z.string()),
});
export type SyncRunRow = z.infer<typeof SyncRunRowSchema>;

/** A failed check of YouTube's format: technical detail only, never personal data. */
export const HealthEventRowSchema = z.strictObject({
  id: z.number().int().positive(),
  /** Named check, e.g. 'home.card-template', 'history.page-parse'. */
  check: z.string().min(1).max(100),
  at: IsoDateTimeSchema,
  detail: nullable(z.string().max(2000)),
});
export type HealthEventRow = z.infer<typeof HealthEventRowSchema>;
