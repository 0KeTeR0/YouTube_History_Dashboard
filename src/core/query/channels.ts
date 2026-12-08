/**
 * Figures of the channels page (docs/05-CATALOGUE.md §5, P4): channels with at least n videos, the most watched
 * channel year by year, discoveries, the channels followed the longest, retention, concentration. Every figure
 * works on the rows of a selection (period and filters, D-50); the discovery of a channel is a fact of the whole
 * history (D-61): the filters decide which channels are shown, never when a channel was discovered. Pure; day
 * numbers only (D-19).
 */
import type { RetentionSettings } from '../settings.ts';
import {
  civilOfDayNum,
  DAYS_PER_MONTH,
  DAYS_PER_YEAR,
  type DayRange,
  rangeLength,
  yearRange,
} from './days.ts';
import { type ChannelRow, channelRows, completion } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';
import { compareChannels, type Top, topWithTies } from './rank.ts';

/** Thresholds of the count of channels with at least n videos. */
export const VIDEO_THRESHOLDS = [1, 2, 5, 10, 20, 50, 100] as const;

/** For each threshold n, the channels of `rows` with at least n distinct videos. */
export function channelsWithAtLeast(
  rows: readonly ChannelRow[],
  thresholds: readonly number[] = VIDEO_THRESHOLDS,
): { n: number; channels: number }[] {
  return thresholds.map((n) => ({ n, channels: rows.filter((row) => row.videos >= n).length }));
}

/**
 * The viewings of `indices` year by year, as contiguous runs when the indices follow the dataset's order (by
 * day, the usual case: a subarray, no copy); grouped otherwise.
 */
export function yearRuns(
  prepared: PreparedDataset,
  indices: Uint32Array,
): { year: number; indices: Uint32Array }[] {
  const runs: { year: number; indices: Uint32Array }[] = [];
  let start = 0;
  let ordered = true;
  for (let position = 1; position <= indices.length; position++) {
    const year = prepared.year[indices[start] as number] as number;
    if (position < indices.length) {
      const next = prepared.year[indices[position] as number] as number;
      if (next === year) continue;
      if (next < year) ordered = false;
    }
    if (indices.length > 0) runs.push({ year, indices: indices.subarray(start, position) });
    start = position;
  }
  if (ordered) return runs;
  const byYear = new Map<number, number[]>();
  for (const index of indices) {
    const year = prepared.year[index] as number;
    const list = byYear.get(year) ?? [];
    list.push(index);
    byYear.set(year, list);
  }
  return [...byYear]
    .sort(([a], [b]) => a - b)
    .map(([year, list]) => ({ year, indices: Uint32Array.from(list) }));
}

/** The rows of the channels of each year of `indices` (computed once for the figures by year). */
export type YearRows = { year: number; rows: ChannelRow[] };

export function channelRowsByYear(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): YearRows[] {
  return yearRuns(prepared, indices).map(({ year, indices: run }) => ({
    year,
    rows: channelRows(prepared, run, watched),
  }));
}

export type YearTop = {
  year: number;
  /** Channels watched that year. */
  channels: number;
  /** The first channel by watched time and by videos (common rule of ties, D-63). */
  byWatched: ChannelRow | null;
  byVideos: ChannelRow | null;
};

/** The most watched channel of each year, by watched time (above 0) and by videos. */
export function topChannelByYear(byYear: readonly YearRows[]): YearTop[] {
  const byWatched = compareChannels('watched');
  const byVideos = compareChannels('videos');
  return byYear.map(({ year, rows }) => {
    let bestWatched: ChannelRow | null = null;
    let bestVideos: ChannelRow | null = null;
    for (const row of rows) {
      if (row.watchedS > 0 && (bestWatched === null || byWatched(row, bestWatched) < 0)) bestWatched = row;
      if (bestVideos === null || byVideos(row, bestVideos) < 0) bestVideos = row;
    }
    return { year, channels: rows.length, byWatched: bestWatched, byVideos: bestVideos };
  });
}

export type Discoveries = {
  /** Channels of the selection discovered within the days of the period. */
  total: number;
  /** Per year of the days of the period: the channels discovered, and the days of that year in the period. */
  byYear: { year: number; channels: number; range: DayRange }[];
  /** Total ÷ days of the period (D-50), per month and per year. */
  perMonth: number;
  perYear: number;
};

/**
 * Discoveries (D-61): the channels of `rows` (a selection) whose discovery, over the whole history, falls within
 * `range` (the days of the period, D-50), counted by year of discovery; their averages over the days of the
 * period. null without any day in the period.
 */
export function discoveries(
  prepared: PreparedDataset,
  rows: readonly ChannelRow[],
  range: DayRange | null,
): Discoveries | null {
  if (range === null) return null;
  const firstYear = civilOfDayNum(range.from).year;
  const lastYear = civilOfDayNum(range.to).year;
  const byYear = Array.from({ length: lastYear - firstYear + 1 }, (_, offset) => {
    const year = firstYear + offset;
    const whole = yearRange(year);
    return {
      year,
      channels: 0,
      range: { from: Math.max(whole.from, range.from), to: Math.min(whole.to, range.to) },
    };
  });
  let total = 0;
  for (const row of rows) {
    const day = prepared.channelDiscovery[row.channel] as number;
    if (day < range.from || day > range.to) continue;
    total++;
    const entry = byYear[civilOfDayNum(day).year - firstYear];
    if (entry !== undefined) entry.channels++;
  }
  const perDay = total / rangeLength(range);
  return { total, byYear, perMonth: perDay * DAYS_PER_MONTH, perYear: perDay * DAYS_PER_YEAR };
}

export type Followed = { row: ChannelRow; discovery: number; spanDays: number };

/**
 * The channels of `rows` followed the longest (D-61): from their discovery (whole history) to their last view in
 * the selection; ties: videos, then watched time, then the earliest discovery.
 */
export function followedLongest(
  prepared: PreparedDataset,
  rows: readonly ChannelRow[],
  count: number,
): Top<Followed> {
  const byVideos = compareChannels('videos');
  const followed = rows
    .map((row) => {
      const discovery = prepared.channelDiscovery[row.channel] as number;
      return { row, discovery, spanDays: row.lastDayNum - discovery };
    })
    .sort((a, b) => b.spanDays - a.spanDays || byVideos(a.row, b.row));
  return topWithTies(followed, count, (entry) => entry.spanDays);
}

export type RetentionRow = { row: ChannelRow; completion: number };

export type Retention = {
  /** Bars of the viewings of the channels of the selection, and their mean (null without any bar). */
  bars: number;
  mean: number | null;
  /** Channels of the selection with at least one bar, and with at least `minBars` bars. */
  withBar: number;
  qualified: number;
  /** Qualified channels finished (completion ≥ `finishedMin`) and abandoned (≤ `abandonedMax`), ranked. */
  finished: RetentionRow[];
  abandoned: RetentionRow[];
};

/**
 * Retention (D-62): the completion of each channel (D-42) compared, rounded to the percent as the lists show it,
 * to the thresholds of the settings, among the channels with at least `minBars` bars. Finished: highest
 * completion first; abandoned: lowest first; ties: more bars, then the common rule of the videos.
 */
export function retention(rows: readonly ChannelRow[], settings: RetentionSettings): Retention {
  let bars = 0;
  let barSum = 0;
  let withBar = 0;
  const finished: RetentionRow[] = [];
  const abandoned: RetentionRow[] = [];
  let qualified = 0;
  for (const row of rows) {
    bars += row.bars;
    barSum += row.barSum;
    if (row.bars > 0) withBar++;
    if (row.bars < settings.minBars) continue;
    qualified++;
    const value = completion(row) as number;
    const shown = Math.round(value);
    if (shown >= settings.finishedMin) finished.push({ row, completion: value });
    else if (shown <= settings.abandonedMax) abandoned.push({ row, completion: value });
  }
  const tie = compareChannels('videos');
  const byBars = (a: RetentionRow, b: RetentionRow) => b.row.bars - a.row.bars || tie(a.row, b.row);
  finished.sort((a, b) => b.completion - a.completion || byBars(a, b));
  abandoned.sort((a, b) => a.completion - b.completion || byBars(a, b));
  return { bars, mean: bars === 0 ? null : barSum / bars, withBar, qualified, finished, abandoned };
}

/** Whether a channel row counts for retention, and its class: 'finished', 'abandoned', 'between' or 'few'. */
export function retentionClass(
  row: ChannelRow,
  settings: RetentionSettings,
): 'finished' | 'abandoned' | 'between' | 'few' {
  if (row.bars < settings.minBars) return 'few';
  const shown = Math.round(completion(row) as number);
  if (shown >= settings.finishedMin) return 'finished';
  if (shown <= settings.abandonedMax) return 'abandoned';
  return 'between';
}

export type ConcentrationPoint = {
  /** Share (0–1) of the watched time that goes to the `count` first channels; null without watched time. */
  share: number | null;
  channels: number;
  topWatchedS: number;
  watchedS: number;
};

function concentrationOf(rows: readonly ChannelRow[], count: number): ConcentrationPoint {
  const sorted = rows.map((row) => row.watchedS).sort((a, b) => b - a);
  let watchedS = 0;
  let topWatchedS = 0;
  sorted.forEach((value, index) => {
    watchedS += value;
    if (index < count) topWatchedS += value;
  });
  return {
    share: watchedS > 0 ? topWatchedS / watchedS : null,
    channels: rows.length,
    topWatchedS,
    watchedS,
  };
}

/**
 * Concentration: the share of the watched time that goes to the `count` first channels (by watched time; who
 * they are does not change the share), over the whole selection (`rows`) and year by year.
 */
export function concentration(
  rows: readonly ChannelRow[],
  byYear: readonly YearRows[],
  count = 10,
): { total: ConcentrationPoint; byYear: (ConcentrationPoint & { year: number })[] } {
  return {
    total: concentrationOf(rows, count),
    byYear: byYear.map(({ year, rows: yearRows }) => ({ year, ...concentrationOf(yearRows, count) })),
  };
}
