/**
 * The race of the channels (docs/05-CATALOGUE.md §4; D-50): each channel's cumulative watched time (or distinct
 * videos) month after month since the start of the period, and the first channels at the end of each month.
 * Pure, two passes over the viewings; day numbers only (D-19).
 */
import type { ChannelMetric } from './calendar.ts';
import { civilOfDayNum, type DayRange, monthRange } from './days.ts';
import type { PreparedDataset } from './prepare.ts';

export type ChannelRace = {
  /** Every month of the range, in order. */
  months: { year: number; month: number }[];
  /** Last day counted by each month: its last day, or the end of the range. */
  monthEnds: number[];
  /** Every channel that is among the first in at least one month (indices into the dataset's channels). */
  channels: number[];
  /** Per month: the cumulative value of each channel of `channels` (same order). */
  values: number[][];
  /** Per month: the first channels, best first (a value > 0; on a tie, the earliest to reach it). */
  tops: number[][];
};

/**
 * The race of `indices` (viewings of the selection) over `range` (the period within the history): the `count`
 * first channels of each month by their cumulative `metric`.
 */
export function channelRace(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  range: DayRange,
  metric: ChannelMetric,
  count = 10,
): ChannelRace {
  const first = civilOfDayNum(range.from);
  const last = civilOfDayNum(range.to);
  const firstKey = first.year * 12 + first.month - 1;
  const monthCount = last.year * 12 + last.month - firstKey;
  const months = Array.from({ length: monthCount }, (_, offset) => ({
    year: Math.floor((firstKey + offset) / 12),
    month: ((firstKey + offset) % 12) + 1,
  }));
  const monthEnds = months.map(({ year, month }) => Math.min(monthRange(year, month).to, range.to));

  // Viewings of the range grouped by month (counting sort: no assumption on the order of `indices`).
  const monthOf = (index: number) =>
    (prepared.year[index] as number) * 12 + (prepared.month[index] as number) - 1 - firstKey;
  const starts = new Int32Array(monthCount + 1);
  const inRange = (index: number) => {
    const day = prepared.dayNum[index] as number;
    return (
      day >= range.from &&
      day <= range.to &&
      (prepared.videoChannel[prepared.video[index] as number] as number) >= 0
    );
  };
  for (const index of indices) {
    if (!inRange(index)) continue;
    const slot = monthOf(index) + 1;
    starts[slot] = (starts[slot] as number) + 1;
  }
  for (let month = 0; month < monthCount; month++) {
    starts[month + 1] = (starts[month + 1] as number) + (starts[month] as number);
  }
  const grouped = new Uint32Array(starts[monthCount] as number);
  const fill = starts.slice(0, monthCount);
  for (const index of indices) {
    if (!inRange(index)) continue;
    const month = monthOf(index);
    const position = fill[month] as number;
    grouped[position] = index;
    fill[month] = position + 1;
  }

  const channelCount = prepared.dataset.channels.length;
  const run = (visit: (month: number, cumulative: Float64Array, reached: Int32Array) => void) => {
    const cumulative = new Float64Array(channelCount);
    const reached = new Int32Array(channelCount).fill(-1);
    const videoSeen = new Uint8Array(prepared.dataset.videos.length);
    for (let month = 0; month < monthCount; month++) {
      for (let position = starts[month] as number; position < (starts[month + 1] as number); position++) {
        const index = grouped[position] as number;
        const video = prepared.video[index] as number;
        const channel = prepared.videoChannel[video] as number;
        let gain = 0;
        if (metric === 'watched') gain = watched[index] as number;
        else if (videoSeen[video] === 0) {
          videoSeen[video] = 1;
          gain = 1;
        }
        if (gain > 0) {
          cumulative[channel] = (cumulative[channel] as number) + gain;
          // When it reached its value: the earlier ranks first on a tie.
          reached[channel] = position;
        }
      }
      visit(month, cumulative, reached);
    }
  };

  // First pass: the first channels of each month (insertion into a short sorted list).
  const tops: number[][] = [];
  const better = (a: number, b: number, cumulative: Float64Array, reached: Int32Array) =>
    (cumulative[a] as number) - (cumulative[b] as number) || (reached[b] as number) - (reached[a] as number);
  run((_, cumulative, reached) => {
    const top: number[] = [];
    for (let channel = 0; channel < channelCount; channel++) {
      if ((cumulative[channel] as number) <= 0) continue;
      if (top.length === count && better(channel, top[count - 1] as number, cumulative, reached) <= 0)
        continue;
      let at = top.length;
      while (at > 0 && better(channel, top[at - 1] as number, cumulative, reached) > 0) at--;
      top.splice(at, 0, channel);
      if (top.length > count) top.pop();
    }
    tops.push(top);
  });

  // Second pass: the cumulative values of every channel that is ever among the first.
  const channels = [...new Set(tops.flat())].sort((a, b) => a - b);
  const values: number[][] = [];
  run((_, cumulative) => {
    values.push(channels.map((channel) => cumulative[channel] as number));
  });
  return { months, monthEnds, channels, values, tops };
}
