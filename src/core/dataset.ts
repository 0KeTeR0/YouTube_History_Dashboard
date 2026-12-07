/**
 * Contract of `data/dataset.json` (docs/01-ARCHITECTURE.md §6.2): written by the preparation (src/ingest),
 * read by the interface and the control tools. ONE schema for writing and reading; a version the code does not
 * know is refused (re-run `npm run ingest`).
 *
 * - References by index into `channels` and `videos` (compact, fast); YouTube ids stay in those tables.
 * - Every date field is precomputed in the dataset's time zone (Europe/Paris, D-19, D-28).
 * - No settings, no aggregate (D-19); nothing of YT-Historian's tokens, settings or logs (01 §6.1).
 * - Holds titles and channel names: `data/` is never committed nor copied into `dist/` (D-20, D-25).
 */
import { z } from 'zod';
import { ChannelIdSchema, VIDEO_KINDS, VideoIdSchema, WATCH_EVENT_SOURCES } from './backup/model.ts';

export const DATASET_FORMAT = 'yohida-dataset';
/** Address where the local servers serve the dataset to the interface (D-20). */
export const DATASET_URL = '/data/dataset.json';
export const DATASET_VERSION = 1;

const Sha256Schema = z.string().regex(/^[0-9a-f]{64}$/, 'not a SHA-256 digest');
const Count = z.number().int().nonnegative();
const Index = z.number().int().nonnegative();
const DayStringSchema = z.iso.date();
const InstantSchema = z.iso.datetime({ offset: true });
/** A bar (01 §3): 0–100, YouTube's integer bar or a percentage computed from an exact position. */
const BarSchema = z.number().min(0).max(100);

/** Fingerprints of what the dataset was built from: the preparation rewrites nothing when they are unchanged. */
export const DatasetSourcesSchema = z.strictObject({
  backup: z.strictObject({
    /** File name, in the backups folder or given by `--backup`. */
    file: z.string().min(1),
    /** `createdAt` written inside the backup. */
    createdAt: InstantSchema,
    /** Format version of the file as written (1 or 2). */
    formatVersion: z.number().int().positive(),
    sha256: Sha256Schema,
  }),
  /** Data API cache (P7). */
  apiCache: z.null(),
  /** Takeout export (P8). */
  takeout: z.null(),
  /** SHA-256 of the preparation code (src/core without query/, src/ingest). */
  builder: Sha256Schema,
});
export type DatasetSources = z.infer<typeof DatasetSourcesSchema>;

/** Control counts of the preparation (01 §2.1 step 4). */
export const DatasetReportSchema = z.strictObject({
  /** Rows read from the backup's tables. */
  rows: z.strictObject({
    channels: Count,
    videos: Count,
    watchEvents: Count,
    progressObservations: Count,
  }),
  viewings: Count,
  /** Viewings with only the day (no exact opening). */
  viewingsWithoutHour: Count,
  /** Viewings with a bar (D-17); the others are "without bar" (D-09). */
  viewingsWithBar: Count,
  /** Exact openings merged with another source's opening less than an hour apart (D-35). */
  mergedOpenings: Count,
  /** Days of the history sync covered by an export viewing of the same video (D-30, watch-days.ts). */
  duplicates: Count,
  /** Viewings that exist only through such a day: counted twice (D-30), kept. */
  duplicateViewings: Count,
  /** Gone videos (01 §3) and their viewings. */
  goneVideos: Count,
  goneViewings: Count,
  /** Viewings of a video longer than the default cap (3 h, D-09). */
  overCap: Count,
  orphans: z.strictObject({
    /** Videos of the backup without any viewing: left out of the dataset. */
    videosWithoutViewing: Count,
    /** Channels without any video kept: left out of the dataset. */
    channelsWithoutVideo: Count,
    /** Progress readings older than the video's first viewing: no viewing to describe (D-17). */
    readingsBeforeViewing: Count,
    /** Progress observations without a usable value (a position without any known duration). */
    observationsWithoutValue: Count,
  }),
});
export type DatasetReport = z.infer<typeof DatasetReportSchema>;

export const DatasetChannelSchema = z.strictObject({
  id: ChannelIdSchema,
  name: z.string().nullable(),
  avatarUrl: z.string().nullable(),
});
export type DatasetChannel = z.infer<typeof DatasetChannelSchema>;

export const DatasetVideoSchema = z.strictObject({
  id: VideoIdSchema,
  title: z.string().nullable(),
  /** Index into `channels`; null for a gone video. */
  channel: Index.nullable(),
  durationS: z.number().nonnegative().nullable(),
  publishedAt: InstantSchema.nullable(),
  /** Local day of `publishedAt` and its day number (age at viewing without parsing, D-19). */
  publishedDay: DayStringSchema.nullable(),
  publishedDayNum: z.number().int().nullable(),
  kind: z.enum(VIDEO_KINDS),
  /** Without channel nor duration: deleted or private before being enriched (01 §3). */
  gone: z.boolean(),
  /** Value of the most recent progress reading of the video (null: none, or YouTube showed no bar). */
  lastBar: BarSchema.nullable(),
});
export type DatasetVideo = z.infer<typeof DatasetVideoSchema>;

export const DatasetViewingSchema = z.strictObject({
  /** Index into `videos`. */
  video: Index,
  /** Local day (Europe/Paris). */
  day: DayStringSchema,
  /** Days since 1970-01-01. */
  dayNum: z.number().int(),
  year: z.number().int(),
  /** 1–12. */
  month: z.number().int().min(1).max(12),
  /** 0 = Monday … 6 = Sunday. */
  weekday: z.number().int().min(0).max(6),
  /** First exact opening of the day; null = only the day is known. */
  at: InstantSchema.nullable(),
  /** Local hour and minute of `at`. */
  hour: z.number().int().min(0).max(23).nullable(),
  minute: z.number().int().min(0).max(59).nullable(),
  /** Exact openings that day (0 = known only by the history sync's day). */
  opens: Count,
  /** Sources of the watch events merged into this viewing, sorted. */
  sources: z.array(z.enum(WATCH_EVENT_SOURCES)).min(1),
  /** Bar of the viewing (D-17); null = without bar (D-09). */
  bar: BarSchema.nullable(),
});
export type DatasetViewing = z.infer<typeof DatasetViewingSchema>;

/** Checks that only make sense on the whole document: indices, order, one viewing per video and day. */
function checkIntegrity(
  dataset: {
    channels: readonly DatasetChannel[];
    videos: readonly DatasetVideo[];
    viewings: readonly DatasetViewing[];
  },
  context: z.RefinementCtx,
) {
  const issue = (path: (string | number)[], message: string) =>
    context.addIssue({ code: 'custom', path, message });
  const { channels, videos, viewings } = dataset;
  videos.forEach((video, index) => {
    if (video.channel !== null && video.channel >= channels.length) {
      issue(['videos', index, 'channel'], `channel index ${video.channel} out of range`);
    }
  });
  const seen = new Set<string>();
  let previous = Number.NEGATIVE_INFINITY;
  viewings.forEach((viewing, index) => {
    if (viewing.video >= videos.length) issue(['viewings', index, 'video'], 'video index out of range');
    if (viewing.dayNum < previous) issue(['viewings', index, 'dayNum'], 'viewings not sorted by day');
    previous = viewing.dayNum;
    const key = `${viewing.video} ${viewing.dayNum}`;
    if (seen.has(key)) issue(['viewings', index], 'two viewings of the same video on the same day');
    seen.add(key);
    if (
      (viewing.at === null) !== (viewing.hour === null) ||
      (viewing.at === null) !== (viewing.minute === null)
    ) {
      issue(['viewings', index, 'at'], 'at, hour and minute must be known together');
    }
    if ((viewing.at === null) !== (viewing.opens === 0)) {
      issue(['viewings', index, 'opens'], 'a viewing has an hour exactly when it has an exact opening');
    }
  });
}

export const DatasetSchema = z
  .strictObject({
    format: z.literal(DATASET_FORMAT),
    version: z.literal(DATASET_VERSION),
    /** When the preparation wrote it. */
    createdAt: InstantSchema,
    timeZone: z.string().min(1),
    sources: DatasetSourcesSchema,
    report: DatasetReportSchema,
    channels: z.array(DatasetChannelSchema),
    videos: z.array(DatasetVideoSchema),
    viewings: z.array(DatasetViewingSchema),
  })
  .superRefine(checkIntegrity);
export type Dataset = z.infer<typeof DatasetSchema>;

export const DATASET_ERROR_CODES = ['not_json', 'not_a_dataset', 'unsupported_version', 'invalid'] as const;
export type DatasetErrorCode = (typeof DATASET_ERROR_CODES)[number];

export class DatasetError extends Error {
  override name = 'DatasetError';
  readonly code: DatasetErrorCode;

  constructor(code: DatasetErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

/** Validates a decoded dataset; throws DatasetError (an unknown version: re-run `npm run ingest`). */
export function parseDataset(json: unknown): Dataset {
  const head = z.object({ format: z.literal(DATASET_FORMAT), version: z.number() }).safeParse(json);
  if (!head.success) throw new DatasetError('not_a_dataset', 'Not a YT-HD dataset');
  if (head.data.version !== DATASET_VERSION) {
    throw new DatasetError(
      'unsupported_version',
      `Dataset version ${head.data.version}, this code reads version ${DATASET_VERSION}: run npm run ingest`,
    );
  }
  const parsed = DatasetSchema.safeParse(json);
  if (!parsed.success) {
    const first = parsed.error.issues.slice(0, 5).map((issue) => `${issue.path.join('.')}: ${issue.message}`);
    throw new DatasetError(
      'invalid',
      `Invalid dataset (${parsed.error.issues.length} problem(s)): ${first.join('; ')}`,
    );
  }
  return parsed.data;
}

/** Parses the text of `data/dataset.json`; throws DatasetError. */
export function decodeDataset(text: string): Dataset {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    throw new DatasetError('not_json', 'Not a JSON document');
  }
  return parseDataset(json);
}
