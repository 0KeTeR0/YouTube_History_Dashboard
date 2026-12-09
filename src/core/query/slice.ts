/**
 * Slices (docs/01-ARCHITECTURE.md §2.3): what a click designates in a figure, as a serialisable descriptor.
 * Several slices combine (all must match). Days are 'YYYY-MM-DD', instants ISO 8601 and videos and channels
 * their YouTube ids, so that a slice outlives a rebuild of the dataset (indices change, ids do not).
 */
import { z } from 'zod';
import { ChannelIdSchema, VideoIdSchema } from '../backup/model.ts';
import { dayNumOf } from '../time.ts';
import { BADGE_IDS, type ChannelBadges, hasBadge } from './badges.ts';
import { type ClassRange, inClosed, inOpenClosed } from './classes.ts';
import type { PreparedDataset } from './prepare.ts';
import { type DiscoveryPaths, lifespanOf, PATH_KINDS } from './relationship.ts';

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
  /** The channels that have this badge (D-66, whole history): every viewing of these channels. */
  z.object({ kind: z.literal('badge'), badge: z.enum(BADGE_IDS) }),
  /**
   * The channels whose relationship lasted `min` to `max` days, bounds included (from the discovery to the last
   * viewing of the whole history, D-66, D-71): every viewing of these channels.
   */
  rangeSchema('lifespan', z.number().int().nonnegative(), true),
  /** The channels discovered this way in the sessions of the selection (D-69): every viewing of these channels. */
  z.object({ kind: z.literal('path'), how: z.enum(PATH_KINDS) }),
  /** Data API (P7, D-82): the videos of this YouTube category, by its id. */
  z.object({ kind: z.literal('category'), category: z.string().regex(/^\d{1,4}$/) }),
  /** The videos of this topic, by the name of its Wikipedia article (`dataset.topics`). */
  z.object({ kind: z.literal('topic'), topic: z.string().regex(/^[^,\s]{1,200}$/) }),
  /** The videos of this language (main subtag, 'zxx': without speech). */
  z.object({ kind: z.literal('language'), language: z.string().regex(/^[a-z]{2,3}$/) }),
  /** Current views of the video, `min` ≤ views ≤ `max`; unknown views never match. */
  rangeSchema('views', z.number().int().nonnegative(), true),
  /** Current subscribers of the channel, `min` ≤ subscribers ≤ `max`; hidden or unknown never match. */
  rangeSchema('subscribers', z.number().int().nonnegative(), true),
  /** The channels whose subscribers are hidden: every viewing of their videos. */
  z.object({ kind: z.literal('hidden'), what: z.literal('subscribers') }),
]);
export type Slice = z.infer<typeof SliceSchema>;

/**
 * What some slices need beyond the dataset: the badges of the channels (`badge`, `lifespan`), the discovery
 * paths of the selection (`path`). Without it, those slices match no viewing.
 */
export type SliceContext = { badges?: ChannelBadges | null; paths?: DiscoveryPaths | null };

/** A test on one viewing index, built once per slice (ids and days resolved outside the loop). */
function matcher(prepared: PreparedDataset, slice: Slice, context: SliceContext): (index: number) => boolean {
  const channelOf = (index: number) => prepared.videoChannel[prepared.video[index] as number] as number;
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
    case 'badge': {
      const badges = context.badges ?? null;
      if (badges === null) return () => false;
      return (index) => {
        const channel = channelOf(index);
        return channel >= 0 && hasBadge(badges, channel, slice.badge);
      };
    }
    case 'lifespan': {
      const badges = context.badges ?? null;
      if (badges === null) return () => false;
      const range: ClassRange = slice;
      return (index) => {
        const facts = badges.facts[channelOf(index)];
        return facts != null && inClosed(range, lifespanOf(facts));
      };
    }
    case 'path': {
      const paths = context.paths ?? null;
      if (paths === null) return () => false;
      const code = PATH_KINDS.indexOf(slice.how);
      return (index) => {
        const channel = channelOf(index);
        return channel >= 0 && paths.kind[channel] === code;
      };
    }
    case 'category': {
      const category = prepared.categoryIndexById.get(slice.category) ?? -2;
      return (index) => prepared.videoCategory[prepared.video[index] as number] === category;
    }
    case 'topic': {
      const topic = prepared.topicIndexById.get(slice.topic);
      if (topic === undefined) return () => false;
      const { videoTopicStart, videoTopics } = prepared;
      return (index) => {
        const video = prepared.video[index] as number;
        const end = videoTopicStart[video + 1] as number;
        for (let at = videoTopicStart[video] as number; at < end; at++)
          if (videoTopics[at] === topic) return true;
        return false;
      };
    }
    case 'language': {
      const language = prepared.languageIndexById.get(slice.language) ?? -2;
      return (index) => prepared.videoLanguage[prepared.video[index] as number] === language;
    }
    case 'views': {
      const range: ClassRange = slice;
      return (index) => {
        const views = prepared.videoViews[prepared.video[index] as number] as number;
        return !Number.isNaN(views) && inClosed(range, views);
      };
    }
    case 'subscribers': {
      const range: ClassRange = slice;
      return (index) => {
        const channel = channelOf(index);
        if (channel < 0) return false;
        const subscribers = prepared.channelSubscribers[channel] as number;
        return !Number.isNaN(subscribers) && inClosed(range, subscribers);
      };
    }
    case 'hidden':
      return (index) => {
        const channel = channelOf(index);
        return channel >= 0 && prepared.channelHidden[channel] === 1;
      };
  }
}

/**
 * The viewings of `indices` (a selection) that match every slice, in the same order; `context` gives what the
 * slices of P5 need (badges, discovery paths).
 */
export function applySlices(
  prepared: PreparedDataset,
  indices: Uint32Array,
  slices: readonly Slice[],
  context: SliceContext = {},
): Uint32Array {
  if (slices.length === 0) return indices;
  const tests = slices.map((slice) => matcher(prepared, slice, context));
  const kept = new Uint32Array(indices.length);
  let count = 0;
  for (const index of indices) {
    if (tests.every((test) => test(index))) kept[count++] = index;
  }
  return kept.slice(0, count);
}
