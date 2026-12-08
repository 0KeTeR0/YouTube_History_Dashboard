/**
 * The common rule of the rankings (D-63): rows are ranked by their measure, then by the other measure (channels:
 * videos ↔ watched time; videos: viewings ↔ watched time), then by the earliest first view in the selection,
 * then by their order in the dataset, so that a ranking is stable. The figure says which other measure breaks
 * its ties, and when the cut of a top falls inside a tie, how many rows of the same value it leaves out. The race
 * of the channels keeps its own rule (D-55: the earliest to reach its value).
 */
import { type ChannelRow, channelRows, type VideoRow } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';

/** What ranks the channels: their watched time, or their distinct videos. */
export type ChannelMetric = 'watched' | 'videos';

export const metricValue = (row: ChannelRow, metric: ChannelMetric) =>
  metric === 'watched' ? row.watchedS : row.videos;

/** Channels by `metric` (largest first), then the other metric, then the earliest first view, then the index. */
export function compareChannels(metric: ChannelMetric): (a: ChannelRow, b: ChannelRow) => number {
  const other: ChannelMetric = metric === 'watched' ? 'videos' : 'watched';
  return (a, b) =>
    metricValue(b, metric) - metricValue(a, metric) ||
    metricValue(b, other) - metricValue(a, other) ||
    a.firstDayNum - b.firstDayNum ||
    a.channel - b.channel;
}

/** What ranks the videos: their viewings (days they were watched), or their watched time. */
export type VideoMetric = 'viewings' | 'watched';

const videoValue = (row: VideoRow, metric: VideoMetric) =>
  metric === 'watched' ? row.watchedS : row.viewings;

/** Videos by `metric` (largest first), then the other metric, then the earliest first view, then the index. */
export function compareVideos(metric: VideoMetric): (a: VideoRow, b: VideoRow) => number {
  const other: VideoMetric = metric === 'watched' ? 'viewings' : 'watched';
  return (a, b) =>
    videoValue(b, metric) - videoValue(a, metric) ||
    videoValue(b, other) - videoValue(a, other) ||
    a.firstDayNum - b.firstDayNum ||
    a.video - b.video;
}

/**
 * Videos by a value of their own (a duration, a day of publication), in `order`; ties broken like the rankings
 * (viewings, watched time, first view, index).
 */
export function compareVideosBy(
  value: (row: VideoRow) => number,
  order: 'asc' | 'desc',
): (a: VideoRow, b: VideoRow) => number {
  const sign = order === 'asc' ? 1 : -1;
  const tie = compareVideos('viewings');
  return (a, b) => sign * (value(a) - value(b)) || tie(a, b);
}

/** The first `count` rows of a ranking, and how many rows after the cut share the value of the last one kept. */
export type Top<R> = { rows: R[]; tiedOut: number };

/** The same from rows already ranked by `compare` (a total order, ties broken). */
export function topWithTies<R>(ranked: readonly R[], count: number, value: (row: R) => number): Top<R> {
  const rows = ranked.slice(0, count);
  const last = rows.at(-1);
  let tiedOut = 0;
  if (last !== undefined) {
    const lastValue = value(last);
    for (let index = count; index < ranked.length && value(ranked[index] as R) === lastValue; index++)
      tiedOut++;
  }
  return { rows, tiedOut };
}

/**
 * The first `count` rows by `compare` (a total order), without sorting them all: one pass that keeps the best so
 * far, then one that counts the rows of the value of the last one kept. Same result as topWithTies() on the
 * rows sorted by `compare`.
 */
export function topBy<R>(
  rows: readonly R[],
  compare: (a: R, b: R) => number,
  count: number,
  value: (row: R) => number,
): Top<R> {
  const kept: R[] = [];
  if (count <= 0) return { rows: kept, tiedOut: 0 };
  for (const row of rows) {
    if (kept.length === count && compare(row, kept[count - 1] as R) >= 0) continue;
    if (kept.length < count) kept.push(row);
    else kept[count - 1] = row;
    for (
      let index = kept.length - 1;
      index > 0 && compare(kept[index] as R, kept[index - 1] as R) < 0;
      index--
    ) {
      const previous = kept[index - 1] as R;
      kept[index - 1] = kept[index] as R;
      kept[index] = previous;
    }
  }
  const last = kept.at(-1);
  if (last === undefined) return { rows: kept, tiedOut: 0 };
  const lastValue = value(last);
  let equal = 0;
  for (const row of rows) if (value(row) === lastValue) equal++;
  let keptEqual = 0;
  for (const row of kept) if (value(row) === lastValue) keptEqual++;
  return { rows: kept, tiedOut: equal - keptEqual };
}

/**
 * The `count` first channels of a set of viewings by `metric` (then by the other metric, then the earliest first
 * view), with their rows; channels at 0 are left out.
 */
export function topChannels(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  metric: ChannelMetric,
  count: number,
): ChannelRow[] {
  return channelRows(prepared, indices, watched)
    .filter((row) => metricValue(row, metric) > 0)
    .sort(compareChannels(metric))
    .slice(0, count);
}
