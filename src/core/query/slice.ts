/**
 * Slices (docs/01-ARCHITECTURE.md §2.3): what a click designates in a figure, as a serialisable descriptor.
 * Several slices combine (all must match). Days are 'YYYY-MM-DD', instants ISO 8601 and videos and channels
 * their YouTube ids, so that a slice outlives a rebuild of the dataset (indices change, ids do not).
 */
import { z } from 'zod';
import { ChannelIdSchema, VideoIdSchema } from '../backup/model.ts';
import { dayNumOf } from '../time.ts';
import { type ClassRange, inClosed, inOpenClosed } from './classes.ts';
import type { PreparedDataset } from './prepare.ts';

const DayStringSchema = z.iso.date();
const InstantSchema = z.iso.datetime({ offset: true });

/** A range of values with at least one bound; `min` < `max` (or ≤ when both bounds are included). */
function rangeSchema<K extends string>(kind: K, value: z.ZodNumber, closed: boolean) {
  return z
    .object({ kind: z.literal(kind), min: value.nullable(), max: value.nullable() })
    .refine((range) => range.min !== null || range.max !== null, { message: 'no bound', path: ['max'] })
    .refine(
      (range) =>
        range.min === null || range.max === null || (closed ? range.min <= range.max : range.min < range.max),
      { message: 'min above max', path: ['max'] },
    );
}

export const SliceSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('day'), day: DayStringSchema }),
  /** The week that starts on this Monday. */
  z.object({ kind: z.literal('week'), monday: DayStringSchema }),
  z.object({ kind: z.literal('month'), year: z.number().int(), month: z.number().int().min(1).max(12) }),
  z.object({ kind: z.literal('year'), year: z.number().int() }),
  z.object({ kind: z.literal('channel'), channelId: ChannelIdSchema }),
  z.object({ kind: z.literal('video'), videoId: VideoIdSchema }),
  /** A range of days, both included (a streak, a pause, what a bar of the race adds up; D-51). */
  z
    .object({ kind: z.literal('days'), from: DayStringSchema, to: DayStringSchema })
    .refine((range) => range.from <= range.to, { message: 'from after to', path: ['to'] }),
  /** A clock hour (0–23) of the first opening: only the viewings whose hour is known (D-60). */
  z.object({ kind: z.literal('hour'), hour: z.number().int().min(0).max(23) }),
  /** A day of the week of the local day, 0 = Monday … 6 = Sunday: every viewing (D-60). */
  z.object({ kind: z.literal('weekday'), weekday: z.number().int().min(0).max(6) }),
  /**
   * A session (D-57, D-60): the viewings whose first opening lies between the first openings of its first and
   * last viewings, both included.
   */
  z
    .object({ kind: z.literal('session'), from: InstantSchema, to: InstantSchema })
    .refine((range) => Date.parse(range.from) <= Date.parse(range.to), {
      message: 'from after to',
      path: ['to'],
    }),
  /** Duration of the video in seconds, `min` < duration ≤ `max`; unknown durations never match (D-64). */
  rangeSchema('duration', z.number().nonnegative(), false),
  /** Age of the video when watched, in days (day − day of publication), `min` ≤ age ≤ `max` (D-64). */
  rangeSchema('age', z.number().int(), true),
  /** Bar of the viewing (0–100), `min` < bar ≤ `max`; viewings without bar never match (D-64). */
  rangeSchema('bar', z.number().min(0).max(100), false),
  /** Channels discovered within these days, both included (D-61): every viewing of these channels. */
  z
    .object({ kind: z.literal('discovered'), from: DayStringSchema, to: DayStringSchema })
    .refine((range) => range.from <= range.to, { message: 'from after to', path: ['to'] }),
]);
export type Slice = z.infer<typeof SliceSchema>;

/** A test on one viewing index, built once per slice (ids and days resolved outside the loop). */
function matcher(prepared: PreparedDataset, slice: Slice): (index: number) => boolean {
  switch (slice.kind) {
    case 'day': {
      const day = dayNumOf(slice.day);
      return (index) => prepared.dayNum[index] === day;
    }
    case 'week': {
      const from = dayNumOf(slice.monday);
      return (index) => {
        const day = prepared.dayNum[index] as number;
        return day >= from && day <= from + 6;
      };
    }
    case 'month':
      return (index) => prepared.year[index] === slice.year && prepared.month[index] === slice.month;
    case 'year':
      return (index) => prepared.year[index] === slice.year;
    case 'channel': {
      const channel = prepared.channelIndexById.get(slice.channelId) ?? -2;
      return (index) => prepared.videoChannel[prepared.video[index] as number] === channel;
    }
    case 'video': {
      const video = prepared.videoIndexById.get(slice.videoId) ?? -1;
      return (index) => prepared.video[index] === video;
    }
    case 'days': {
      const from = dayNumOf(slice.from);
      const to = dayNumOf(slice.to);
      return (index) => {
        const day = prepared.dayNum[index] as number;
        return day >= from && day <= to;
      };
    }
    case 'hour':
      return (index) => prepared.hour[index] === slice.hour;
    case 'weekday':
      return (index) => prepared.weekday[index] === slice.weekday;
    case 'session': {
      // Read once per slice, outside the loop (D-19); a viewing without an hour has NaN and never matches.
      const from = Date.parse(slice.from);
      const to = Date.parse(slice.to);
      return (index) => {
        const at = prepared.atMs[index] as number;
        return at >= from && at <= to;
      };
    }
    case 'duration': {
      const range: ClassRange = slice;
      // NaN (unknown duration) fails every comparison: it never matches.
      return (index) => {
        const seconds = prepared.videoDuration[prepared.video[index] as number] as number;
        return !Number.isNaN(seconds) && inOpenClosed(range, seconds);
      };
    }
    case 'age': {
      const range: ClassRange = slice;
      return (index) => {
        const published = prepared.videoPublished[prepared.video[index] as number] as number;
        return !Number.isNaN(published) && inClosed(range, (prepared.dayNum[index] as number) - published);
      };
    }
    case 'bar': {
      const range: ClassRange = slice;
      return (index) => {
        const bar = prepared.bar[index] as number;
        return !Number.isNaN(bar) && inOpenClosed(range, bar);
      };
    }
    case 'discovered': {
      const from = dayNumOf(slice.from);
      const to = dayNumOf(slice.to);
      return (index) => {
        const channel = prepared.videoChannel[prepared.video[index] as number] as number;
        if (channel < 0) return false;
        const day = prepared.channelDiscovery[channel] as number;
        return day >= from && day <= to;
      };
    }
  }
}

/** The viewings of `indices` (a selection) that match every slice, in the same order. */
export function applySlices(
  prepared: PreparedDataset,
  indices: Uint32Array,
  slices: readonly Slice[],
): Uint32Array {
  if (slices.length === 0) return indices;
  const tests = slices.map((slice) => matcher(prepared, slice));
  const kept = new Uint32Array(indices.length);
  let count = 0;
  for (const index of indices) {
    if (tests.every((test) => test(index))) kept[count++] = index;
  }
  return kept.slice(0, count);
}
