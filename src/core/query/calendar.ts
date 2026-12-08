/**
 * The activity calendar (docs/05-CATALOGUE.md §4; D-50): one year at a time (or the last 12 months in one
 * block), every day drawn, the days outside the period marked as such; its colour levels; the most watched
 * channels of what it shows and their days. Pure; day numbers only (D-19).
 */
import type { Period } from '../settings.ts';
import { civilOfDayNum, type DailySeries, type DayRange, yearRange } from './days.ts';
import { type ChannelRow, channelRows } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';
import { periodBounds } from './select.ts';

/** What the calendar shows: a year, or the last 12 months in one block. */
export type CalendarWindow =
  | { kind: 'year'; year: number; range: DayRange }
  | { kind: 'last12'; range: DayRange };

/**
 * The windows the calendar offers for a period: each year that meets the period within the history, most
 * recent first; with the period "12 derniers mois", first those 12 months in one block.
 */
export function calendarWindows(period: Period, range: DayRange | null, today: string): CalendarWindow[] {
  if (range === null) return [];
  const windows: CalendarWindow[] = [];
  if (period.kind === 'last12') {
    const bounds = periodBounds(period, today);
    if (bounds !== null) windows.push({ kind: 'last12', range: bounds });
  }
  const first = civilOfDayNum(range.from).year;
  for (let year = civilOfDayNum(range.to).year; year >= first; year--) {
    windows.push({ kind: 'year', year, range: yearRange(year) });
  }
  return windows;
}

/** Where a day of the calendar stands: outside the history before or after it, outside the period, or in it. */
export type DayState = 'before' | 'after' | 'out' | 'in';

export type CalendarDay = {
  dayNum: number;
  state: DayState;
  /** 0 outside the period. */
  viewings: number;
  watchedS: number;
};

/**
 * Every day of the window, with its viewings and watched time when it is in the period (`daily` covers the
 * period within the history, `range`); `history` tells the days before the first viewing and after the backup.
 */
export function calendarDays(
  window: DayRange,
  daily: DailySeries | null,
  history: DayRange | null,
): CalendarDay[] {
  const days: CalendarDay[] = [];
  for (let dayNum = window.from; dayNum <= window.to; dayNum++) {
    const position = daily === null ? -1 : dayNum - daily.range.from;
    if (daily !== null && position >= 0 && position < daily.viewings.length) {
      days.push({
        dayNum,
        state: 'in',
        viewings: daily.viewings[position] as number,
        watchedS: daily.watchedS[position] as number,
      });
      continue;
    }
    const state: DayState =
      history !== null && dayNum < history.from
        ? 'before'
        : history !== null && dayNum > history.to
          ? 'after'
          : 'out';
    days.push({ dayNum, state, viewings: 0, watchedS: 0 });
  }
  return days;
}

/**
 * Thresholds of the colour levels: the quartiles of the positive values (the days with a viewing). A value
 * v > 0 has level 1 + the number of thresholds below it (1 to 4).
 */
export function levelThresholds(values: ArrayLike<number>): number[] {
  const positive: number[] = [];
  for (let index = 0; index < values.length; index++) {
    const value = values[index] as number;
    if (value > 0) positive.push(value);
  }
  if (positive.length === 0) return [];
  positive.sort((a, b) => a - b);
  const quantile = (q: number) =>
    positive[Math.min(positive.length - 1, Math.floor(q * positive.length))] as number;
  return [quantile(0.25), quantile(0.5), quantile(0.75)];
}

/** Level of a value: 0 for none, then 1 to 4 (thresholds of levelThresholds). */
export function levelOf(value: number, thresholds: readonly number[]): number {
  if (value <= 0) return 0;
  let level = 1;
  for (const threshold of thresholds) if (value > threshold) level++;
  return level;
}

/** What ranks the channels: their watched time, or their distinct videos. */
export type ChannelMetric = 'watched' | 'videos';

export const metricValue = (row: ChannelRow, metric: ChannelMetric) =>
  metric === 'watched' ? row.watchedS : row.videos;

/**
 * The `count` first channels of a set of viewings by `metric` (then by the other metric, then the earliest
 * discovered), with their rows.
 */
export function topChannels(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  metric: ChannelMetric,
  count: number,
): ChannelRow[] {
  const other: ChannelMetric = metric === 'watched' ? 'videos' : 'watched';
  return channelRows(prepared, indices, watched)
    .filter((row) => metricValue(row, metric) > 0)
    .sort(
      (a, b) =>
        metricValue(b, metric) - metricValue(a, metric) ||
        metricValue(b, other) - metricValue(a, other) ||
        a.firstDayNum - b.firstDayNum ||
        a.channel - b.channel,
    )
    .slice(0, count);
}

/** The days (sorted, distinct) on which a channel was watched among `indices`. */
export function channelDays(prepared: PreparedDataset, indices: Uint32Array, channel: number): number[] {
  const days = new Set<number>();
  for (const index of indices) {
    if (prepared.videoChannel[prepared.video[index] as number] === channel)
      days.add(prepared.dayNum[index] as number);
  }
  return [...days].sort((a, b) => a - b);
}
