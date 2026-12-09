/**
 * Mon année YouTube (docs/05-CATALOGUE.md §8, P6): the years of the history, the days of a year within it, and
 * the facts a retrospective tells, built from the functions of the other pages (key figures, channel rows, the
 * ranking rule, the daily series and its busiest days, discoveries, concentration, month buckets), so that its
 * figures equal theirs for the same selection. The only new computation is the comparison with the previous
 * year: over the same days of both years (D-75), with the ranks of the channels then. Pure; day numbers only
 * (D-19).
 */
import type { ChannelBadges } from './badges.ts';
import { concentration, discoveries } from './channels.ts';
import {
  type Averages,
  averages,
  busiestDays,
  civilOfDayNum,
  type DailySeries,
  type DayRange,
  type DayTotals,
  dailySeries,
  dayNumOfCivil,
  rangeLength,
  yearRange,
} from './days.ts';
import { type KeyFigures, keyFigures } from './key-figures.ts';
import { type ChannelRow, channelRows } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';
import { type ChannelMetric, compareChannels, metricValue, type Top, topBy } from './rank.ts';
import { type TimelineBucket, timelineBuckets } from './timeline.ts';

// ---------------------------------------------------------------------------------------------- the years

/** The calendar years of the history (D-50), oldest first; none without history. */
export function historyYears(history: DayRange | null): number[] {
  if (history === null) return [];
  const first = civilOfDayNum(history.from).year;
  const last = civilOfDayNum(history.to).year;
  return Array.from({ length: last - first + 1 }, (_, offset) => first + offset);
}

export type YearSpan = {
  year: number;
  /** The days of the year within the history (D-50): the base of its averages and of its figures of time. */
  range: DayRange;
  /** The first year of the history: no previous year to compare with. */
  first: boolean;
  /** The history starts after 1 January (the first year), or ends before 31 December (the year in progress). */
  startsLate: boolean;
  inProgress: boolean;
};

/** The days of `year` within the history; null when the history does not meet it. */
export function yearSpan(history: DayRange | null, year: number): YearSpan | null {
  if (history === null) return null;
  const whole = yearRange(year);
  const from = Math.max(whole.from, history.from);
  const to = Math.min(whole.to, history.to);
  if (from > to) return null;
  return {
    year,
    range: { from, to },
    first: civilOfDayNum(history.from).year === year,
    startsLate: from > whole.from,
    inProgress: to < whole.to,
  };
}

/** The same days of a year and of the previous one, compared (D-75). */
export type SameDays = {
  current: DayRange;
  previous: DayRange;
  /** Both whole years: the comparison is the years themselves. */
  whole: boolean;
};

/** Month × 100 + day of a day number: 1 January = 101, 31 December = 1231. */
const monthDayOf = (dayNum: number) => {
  const { month, day } = civilOfDayNum(dayNum);
  return month * 100 + day;
};

/** The day of `year` at month-day `value`; a 29 February outside a leap year: the 1st of March as a start, the
 * 28th of February as an end. */
function dayAt(year: number, value: number, end: boolean): number {
  const month = Math.floor(value / 100);
  const day = value % 100;
  const length = dayNumOfCivil(year, month + 1, 1) - dayNumOfCivil(year, month, 1);
  if (day <= length) return dayNumOfCivil(year, month, day);
  return end ? dayNumOfCivil(year, month, length) : dayNumOfCivil(year, month + 1, 1);
}

/**
 * The days of the year that the history covers in both `year` and `year − 1` (D-75): the latest start and the
 * earliest end, as days of the year (month and day). Two whole years: the whole years; the year in progress: from
 * 1 January to the day of the backup in both; the year after a first year that starts late: from that start in
 * both. null for the first year of the history (no previous year).
 */
export function sameDays(history: DayRange | null, year: number): SameDays | null {
  const current = yearSpan(history, year);
  const previous = yearSpan(history, year - 1);
  if (current === null || previous === null) return null;
  const start = Math.max(monthDayOf(current.range.from), monthDayOf(previous.range.from));
  const end = Math.min(monthDayOf(current.range.to), monthDayOf(previous.range.to));
  if (start > end) return null;
  return {
    current: { from: dayAt(year, start, false), to: dayAt(year, end, true) },
    previous: { from: dayAt(year - 1, start, false), to: dayAt(year - 1, end, true) },
    whole: start === 101 && end === 1231,
  };
}

/**
 * The viewings of `indices` whose day falls within `range`. `indices` follow the dataset's order (by day, as a
 * selection does): a subarray found by two binary searches, no copy.
 */
export function viewingsWithin(
  prepared: PreparedDataset,
  indices: Uint32Array,
  range: DayRange,
): Uint32Array {
  const firstAtLeast = (day: number) => {
    let low = 0;
    let high = indices.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if ((prepared.dayNum[indices[middle] as number] as number) < day) low = middle + 1;
      else high = middle;
    }
    return low;
  };
  return indices.subarray(firstAtLeast(range.from), firstAtLeast(range.to + 1));
}

// --------------------------------------------------------------------------------------- facts of a year

export type YearFacts = {
  /** The days these facts are counted on. */
  range: DayRange;
  /** Key figures (the overview's, D-39). */
  figures: KeyFigures;
  /** Averages over the days of the range (D-50); null without any day. */
  averages: Averages | null;
  /** The channels watched (lists, P1), in order of first viewing. */
  rows: ChannelRow[];
  /** Day by day, and the busiest days (the overview's, D-50). */
  daily: DailySeries;
  busiest: { byViewings: DayTotals; byWatched: DayTotals } | null;
  /** Channels of `rows` discovered on these days (D-61), and the watched time that goes to them. */
  discovered: number;
  discoveredWatchedS: number;
  /** Share of the watched time that goes to the 10 first channels (the concentration of P4, D-65). */
  concentration: number | null;
};

/**
 * What a retrospective tells of a set of viewings over a range of days (a year within the history, or the same
 * days of two years): the functions of the other pages, run on that set; `indices` are taken within the range.
 */
export function yearFacts(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  range: DayRange,
): YearFacts {
  const kept = viewingsWithin(prepared, indices, range);
  const figures = keyFigures(prepared, kept, watched);
  const rows = channelRows(prepared, kept, watched);
  const daily = dailySeries(prepared, kept, watched, range);
  const found = discoveries(prepared, rows, range);
  let discoveredWatchedS = 0;
  for (const row of rows) {
    const day = prepared.channelDiscovery[row.channel] as number;
    if (day >= range.from && day <= range.to) discoveredWatchedS += row.watchedS;
  }
  return {
    range,
    figures,
    averages: averages(
      { viewings: figures.viewings, watchedS: figures.watchedS },
      rangeLength(range),
      figures.activeDays,
    ),
    rows,
    daily,
    busiest: busiestDays(daily),
    discovered: found?.total ?? 0,
    discoveredWatchedS,
    concentration: concentration(rows, []).total.share,
  };
}

/** The channels of a set of rows that have a value for `metric`, in the order of the common rule (D-63). */
export function rankedChannels(rows: readonly ChannelRow[], metric: ChannelMetric): ChannelRow[] {
  return rows.filter((row) => metricValue(row, metric) > 0).sort(compareChannels(metric));
}

/** The first `count` channels by `metric` (the common rule, D-63; channels at 0 left out). */
export function yearTop(rows: readonly ChannelRow[], metric: ChannelMetric, count = 10): Top<ChannelRow> {
  return topBy(
    rows.filter((row) => metricValue(row, metric) > 0),
    compareChannels(metric),
    count,
    (row) => metricValue(row, metric),
  );
}

/** How a channel of the top of a year stands against the previous year. */
export type Move =
  /** Discovered within the year (D-61). */
  | { kind: 'new' }
  /** Watched before, but not on the same days of the previous year. */
  | { kind: 'back' }
  /** Its rank then (null: watched then, but without any value for the metric). */
  | { kind: 'ranked'; previous: number | null }
  /** The first year of the history: nothing to compare with. */
  | { kind: 'none' };

/** Rank (1 = first) of each channel of `rows` by `metric`; the channels at 0 have none. */
export function ranksOf(rows: readonly ChannelRow[], metric: ChannelMetric): Map<number, number> {
  return new Map(rankedChannels(rows, metric).map((row, index) => [row.channel, index + 1]));
}

/**
 * The move of each channel of a top: new when discovered within `range` (the year), back when not watched on the
 * same days of the previous year, else its rank then. `previous`: the rows of the previous year on the same
 * days, null for the first year.
 */
export function topMoves(
  prepared: PreparedDataset,
  top: readonly ChannelRow[],
  previous: readonly ChannelRow[] | null,
  metric: ChannelMetric,
  range: DayRange,
): Move[] {
  const watchedThen = previous === null ? null : new Set(previous.map((row) => row.channel));
  const ranks = previous === null ? null : ranksOf(previous, metric);
  return top.map((row): Move => {
    const discovery = prepared.channelDiscovery[row.channel] as number;
    if (discovery >= range.from && discovery <= range.to) return { kind: 'new' };
    if (watchedThen === null || ranks === null) return { kind: 'none' };
    if (!watchedThen.has(row.channel)) return { kind: 'back' };
    return { kind: 'ranked', previous: ranks.get(row.channel) ?? null };
  });
}

/** The channels of the previous top that left it, with their rank in the year (null: not watched). */
export function topExits(
  currentRows: readonly ChannelRow[],
  currentTop: readonly ChannelRow[],
  previousTop: readonly ChannelRow[],
  metric: ChannelMetric,
): { row: ChannelRow; previousRank: number; rank: number | null }[] {
  const kept = new Set(currentTop.map((row) => row.channel));
  const ranks = ranksOf(currentRows, metric);
  return previousTop.flatMap((row, index) =>
    kept.has(row.channel) ? [] : [{ row, previousRank: index + 1, rank: ranks.get(row.channel) ?? null }],
  );
}

/** The channel with the most of `metric` among a set of viewings (the common rule, D-63); null without any. */
export function leadingChannel(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  metric: ChannelMetric,
): ChannelRow | null {
  return yearTop(channelRows(prepared, indices, watched), metric, 1).rows[0] ?? null;
}

/**
 * The best start of a year (shown when it has no ⚡): among the channels of `rows` discovered within `range`,
 * the one with the most distinct videos in its first days (the start of the badges, D-71), then the earliest
 * discovery, then the common rule by videos. null without any discovery.
 */
export function bestStart(
  prepared: PreparedDataset,
  badges: ChannelBadges,
  rows: readonly ChannelRow[],
  range: DayRange,
): ChannelRow | null {
  const byVideos = compareChannels('videos');
  let best: ChannelRow | null = null;
  let bestStart = -1;
  let bestDiscovery = 0;
  for (const row of rows) {
    const discovery = prepared.channelDiscovery[row.channel] as number;
    if (discovery < range.from || discovery > range.to) continue;
    const start = badges.facts[row.channel]?.startVideos ?? 0;
    if (
      best === null ||
      start > bestStart ||
      (start === bestStart &&
        (discovery < bestDiscovery || (discovery === bestDiscovery && byVideos(row, best) < 0)))
    ) {
      best = row;
      bestStart = start;
      bestDiscovery = discovery;
    }
  }
  return best;
}

/** The months of a daily series (the timeline's month buckets, P2), by month number 1–12 of its year. */
export function monthsOf(daily: DailySeries): (TimelineBucket | null)[] {
  const months: (TimelineBucket | null)[] = new Array(12).fill(null);
  for (const bucket of timelineBuckets(daily, 'month')) months[bucket.number - 1] = bucket;
  return months;
}

// ---------------------------------------------------------------------------------------- the years hub

export type YearSummary = {
  span: YearSpan;
  facts: YearFacts;
  /** Watched time of the same days of the year and of the previous one (D-75); null for the first year. */
  sameWatchedS: { current: number; previous: number } | null;
  /** The first channel of the year by watched time (the common rule). */
  first: ChannelRow | null;
};

/** Watched time of a daily series over a range of its days. */
function watchedWithin(daily: DailySeries, range: DayRange): number {
  let total = 0;
  for (let day = Math.max(range.from, daily.range.from); day <= Math.min(range.to, daily.range.to); day++)
    total += daily.watchedS[day - daily.range.from] as number;
  return total;
}

/**
 * One summary per year of the history, from a selection over every year (the period left out): the facts of
 * each year (the same as its page) and the watched time compared on the same days.
 */
export function yearSummaries(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): YearSummary[] {
  const { history } = prepared;
  const summaries: YearSummary[] = [];
  for (const year of historyYears(history)) {
    const span = yearSpan(history, year);
    if (span === null) continue;
    const facts = yearFacts(prepared, indices, watched, span.range);
    summaries.push({
      span,
      facts,
      sameWatchedS: null,
      first: yearTop(facts.rows, 'watched', 1).rows[0] ?? null,
    });
  }
  summaries.forEach((summary, index) => {
    const before = summaries[index - 1];
    const same = sameDays(history, summary.span.year);
    if (before === undefined || same === null) return;
    summary.sameWatchedS = {
      current: watchedWithin(summary.facts.daily, same.current),
      previous: watchedWithin(before.facts.daily, same.previous),
    };
  });
  return summaries;
}
