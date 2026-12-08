/**
 * Settings of the interface (docs/01-ARCHITECTURE.md §6.3; docs/05-CATALOGUE.md §1): watched time and global
 * filters (P0, read by the query layer), display (P1), thresholds of the retention of the channels (P4), and
 * their versioned envelope in the `localStorage` (tolerant reading, section by section; strict writing).
 */
import { z } from 'zod';

const DayStringSchema = z.iso.date();

/** Methods of the watched time (D-04): the video's duration, or what the bar says was watched. */
export const WATCH_TIME_METHODS = ['duration', 'bar'] as const;
export type WatchTimeMethod = (typeof WATCH_TIME_METHODS)[number];

/** A viewing without bar, with the `bar` method: counted whole (default) or not at all (D-09). */
export const NO_BAR_RULES = ['full', 'none'] as const;
export type NoBarRule = (typeof NO_BAR_RULES)[number];

/** Default cap of the watched time counted for one viewing: 3 h (D-09). */
export const DEFAULT_CAP_S = 10_800;

export const WatchTimeSettingsSchema = z.object({
  method: z.enum(WATCH_TIME_METHODS).default('duration'),
  noBar: z.enum(NO_BAR_RULES).default('full'),
  /** Cap per viewing, in seconds (from 1 min to 7 days). */
  capS: z
    .number()
    .int()
    .min(60)
    .max(7 * 86_400)
    .default(DEFAULT_CAP_S),
});
export type WatchTimeSettings = z.infer<typeof WatchTimeSettingsSchema>;

/** Period filter on the day of the viewings (01 §3). `last12`: the year that ends today, today included. */
export const PeriodSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('all') }),
  z.object({ kind: z.literal('year'), year: z.number().int().min(1970).max(9999) }),
  z.object({ kind: z.literal('last12') }),
  z
    .object({ kind: z.literal('range'), from: DayStringSchema, to: DayStringSchema })
    .refine((range) => range.from <= range.to, { message: 'from after to', path: ['to'] }),
]);
export type Period = z.infer<typeof PeriodSchema>;

/** Bounds of the videos' duration, in seconds; null = no bound on that side. */
export const DurationRangeSchema = z
  .object({
    min: z.number().nonnegative().nullable(),
    max: z.number().nonnegative().nullable(),
  })
  .refine((range) => range.min === null || range.max === null || range.min <= range.max, {
    message: 'min above max',
    path: ['max'],
  });
export type DurationRange = z.infer<typeof DurationRangeSchema>;

export const FiltersSchema = z.object({
  period: PeriodSchema.default({ kind: 'all' }),
  /** A viewing whose watched time is under this is left out (seconds). */
  minWatchedS: z.number().int().nonnegative().default(0),
  /** Duration of the videos; null = no filter. A video of unknown duration fails any active bound. */
  durationS: DurationRangeSchema.nullable().default(null),
  /** Gone videos (01 §3) included or not. */
  includeGone: z.boolean().default(true),
});
export type Filters = z.infer<typeof FiltersSchema>;

export const DEFAULT_WATCH_TIME: WatchTimeSettings = WatchTimeSettingsSchema.parse({});
export const DEFAULT_FILTERS: Filters = FiltersSchema.parse({});

/** Theme of the interface: the system's, or forced light or dark. */
export const THEMES = ['system', 'light', 'dark'] as const;
export type Theme = (typeof THEMES)[number];

export const UiSettingsSchema = z.object({
  theme: z.enum(THEMES).default('system'),
});
export type UiSettings = z.infer<typeof UiSettingsSchema>;

export const DEFAULT_UI: UiSettings = UiSettingsSchema.parse({});

/**
 * Retention of the channels (D-62): a channel with at least `minBars` bars is finished when its completion,
 * rounded to the percent, is at least `finishedMin`, abandoned when it is at most `abandonedMax`.
 */
export const RetentionSettingsSchema = z
  .object({
    finishedMin: z.number().int().min(1).max(100).default(90),
    abandonedMax: z.number().int().min(0).max(99).default(35),
    minBars: z.number().int().min(1).max(1000).default(10),
  })
  .refine((settings) => settings.abandonedMax < settings.finishedMin, {
    message: 'abandoned at or above finished',
    path: ['abandonedMax'],
  });
export type RetentionSettings = z.infer<typeof RetentionSettingsSchema>;

export const DEFAULT_RETENTION: RetentionSettings = RetentionSettingsSchema.parse({});

/**
 * Settings of the interface as kept in the `localStorage` (01 §6.3): one versioned envelope, one section per
 * concern. Reading is tolerant, section by section; writing is strict.
 */
export const SETTINGS_STORAGE_KEY = 'yohida.settings';
export const SETTINGS_VERSION = 1;

export const StoredSettingsSchema = z.strictObject({
  version: z.literal(SETTINGS_VERSION),
  watchTime: WatchTimeSettingsSchema,
  filters: FiltersSchema,
  ui: UiSettingsSchema,
  retention: RetentionSettingsSchema,
});

export type Settings = {
  watchTime: WatchTimeSettings;
  filters: Filters;
  ui: UiSettings;
  retention: RetentionSettings;
};

export const DEFAULT_SETTINGS: Settings = {
  watchTime: DEFAULT_WATCH_TIME,
  filters: DEFAULT_FILTERS,
  ui: DEFAULT_UI,
  retention: DEFAULT_RETENTION,
};

const SECTIONS = {
  watchTime: WatchTimeSettingsSchema,
  filters: FiltersSchema,
  ui: UiSettingsSchema,
  retention: RetentionSettingsSchema,
} as const;

/**
 * Settings read from the stored text (null: nothing stored). Tolerant: unreadable text, an unknown version or a
 * missing envelope give the defaults; an invalid or missing section (a text stored before it existed) falls back
 * to its own defaults and leaves the others as stored; a missing field takes its default.
 */
export function readStoredSettings(text: string | null): Settings {
  if (text === null) return DEFAULT_SETTINGS;
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return DEFAULT_SETTINGS;
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json)) return DEFAULT_SETTINGS;
  const envelope = json as Record<string, unknown>;
  if (envelope.version !== SETTINGS_VERSION) return DEFAULT_SETTINGS;
  const section = <K extends keyof typeof SECTIONS>(key: K): Settings[K] => {
    const parsed = SECTIONS[key].safeParse(envelope[key] ?? {});
    return (parsed.success ? parsed.data : DEFAULT_SETTINGS[key]) as Settings[K];
  };
  return {
    watchTime: section('watchTime'),
    filters: section('filters'),
    ui: section('ui'),
    retention: section('retention'),
  };
}

/** Text to store; throws on an invalid value (strict writing: a bug, never silently stored). */
export function storedSettingsText(settings: Settings): string {
  return JSON.stringify(StoredSettingsSchema.parse({ version: SETTINGS_VERSION, ...settings }));
}
