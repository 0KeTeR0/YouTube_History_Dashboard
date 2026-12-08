/**
 * Slices (docs/01-ARCHITECTURE.md §2.3): what a click designates in a figure, as a serialisable descriptor.
 * Several slices combine (all must match). Days are 'YYYY-MM-DD' and videos and channels their YouTube ids, so
 * that a slice outlives a rebuild of the dataset (indices change, ids do not).
 */
import { z } from 'zod';
import { ChannelIdSchema, VideoIdSchema } from '../backup/model.ts';
import { dayNumOf } from '../time.ts';
import type { PreparedDataset } from './prepare.ts';

const DayStringSchema = z.iso.date();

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
