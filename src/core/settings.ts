/**
 * Watched-time settings and global filters, with their defaults (docs/01-ARCHITECTURE.md §6.3, sections
 * `watchTime` and `filters`; docs/05-CATALOGUE.md §1). P0 defines them for the query layer; P1 adds the other
 * sections and their persistence in the `localStorage` (tolerant reading, section by section).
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
