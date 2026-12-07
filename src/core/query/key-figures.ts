/**
 * Key figures (docs/05-CATALOGUE.md §3): videos watched, viewings, watched time, distinct channels, period
 * covered; in total and by year (D-39). Checked against an independent recomputation from the raw backup
 * (tools/verify.ts).
 */
import { dayOfNum } from '../time.ts';
import type { PreparedDataset } from './prepare.ts';

export type KeyFigures = {
  /** Distinct videos. */
  videos: number;
  viewings: number;
  /** Sum of the watched seconds (whole seconds, D-36). */
  watchedS: number;
  /** Distinct channels of the videos (gone videos have none). */
  channels: number;
  /** First and last day with a viewing; null when there is none. */
  firstDay: string | null;
  lastDay: string | null;
  /** Days from the first to the last, both included (0 when there is none). */
  spanDays: number;
  /** Days with at least one viewing. */
  activeDays: number;
};

type Accumulator = {
  videos: Set<number>;
  channels: Set<number>;
  days: Set<number>;
  viewings: number;
  watchedS: number;
  firstDayNum: number;
  lastDayNum: number;
};

const emptyAccumulator = (): Accumulator => ({
  videos: new Set(),
  channels: new Set(),
  days: new Set(),
  viewings: 0,
  watchedS: 0,
  firstDayNum: Number.POSITIVE_INFINITY,
  lastDayNum: Number.NEGATIVE_INFINITY,
});

function add(accumulator: Accumulator, prepared: PreparedDataset, index: number, watched: Float64Array) {
  const video = prepared.video[index] as number;
  const day = prepared.dayNum[index] as number;
  const channel = prepared.videoChannel[video] as number;
  accumulator.videos.add(video);
  if (channel >= 0) accumulator.channels.add(channel);
  accumulator.days.add(day);
  accumulator.viewings++;
  accumulator.watchedS += watched[index] as number;
  if (day < accumulator.firstDayNum) accumulator.firstDayNum = day;
  if (day > accumulator.lastDayNum) accumulator.lastDayNum = day;
}

function figures(accumulator: Accumulator): KeyFigures {
  const any = accumulator.viewings > 0;
  return {
    videos: accumulator.videos.size,
    viewings: accumulator.viewings,
    watchedS: accumulator.watchedS,
    channels: accumulator.channels.size,
    firstDay: any ? dayOfNum(accumulator.firstDayNum) : null,
    lastDay: any ? dayOfNum(accumulator.lastDayNum) : null,
    spanDays: any ? accumulator.lastDayNum - accumulator.firstDayNum + 1 : 0,
    activeDays: accumulator.days.size,
  };
}

/** Key figures of a set of viewings (a selection, possibly sliced). */
export function keyFigures(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): KeyFigures {
  const accumulator = emptyAccumulator();
  for (const index of indices) add(accumulator, prepared, index, watched);
  return figures(accumulator);
}

/** Key figures of each year (local year of the viewings' day), oldest first. */
export function keyFiguresByYear(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): { year: number; figures: KeyFigures }[] {
  const byYear = new Map<number, Accumulator>();
  for (const index of indices) {
    const year = prepared.year[index] as number;
    let accumulator = byYear.get(year);
    if (accumulator === undefined) {
      accumulator = emptyAccumulator();
      byYear.set(year, accumulator);
    }
    add(accumulator, prepared, index, watched);
  }
  return [...byYear]
    .sort(([a], [b]) => a - b)
    .map(([year, accumulator]) => ({ year, figures: figures(accumulator) }));
}
