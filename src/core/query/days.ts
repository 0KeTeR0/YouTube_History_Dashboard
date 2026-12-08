/**
 * Days of the query layer (docs/01-ARCHITECTURE.md §2.3, D-19, D-50): calendar arithmetic on day numbers (no
 * Date, nothing parsed), the days of a period within the history, the viewings and watched time of a set of
 * viewings day by day, its busiest days, its averages and the gone videos of a period.
 */
import type { Period } from '../settings.ts';
import { weekdayOfDayNum } from '../time.ts';
import type { PreparedDataset } from './prepare.ts';
import { periodBounds } from './select.ts';

/** Days from `from` to `to`, both included (day numbers: days since 1970-01-01). */
export type DayRange = { from: number; to: number };

export const rangeLength = (range: DayRange | null) => (range === null ? 0 : range.to - range.from + 1);

/**
 * Year, month (1–12) and day of a day number, by integer arithmetic (proleptic Gregorian calendar; the
 * `civil_from_days` algorithm of H. Hinnant, public domain).
 */
export function civilOfDayNum(dayNum: number): { year: number; month: number; day: number } {
  const z = dayNum + 719_468;
  const era = Math.floor(z / 146_097);
  const doe = z - era * 146_097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36_524) - Math.floor(doe / 146_096)) / 365,
  );
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

/** Day number of a calendar day (`days_from_civil` of H. Hinnant); `day` may overflow the month. */
export function dayNumOfCivil(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (month > 2 ? month - 3 : month + 9) + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146_097 + doe - 719_468;
}

const pad2 = (value: number) => String(value).padStart(2, '0');

/** 'YYYY-MM-DD' of a day number, by arithmetic. */
export function dayString(dayNum: number): string {
  const { year, month, day } = civilOfDayNum(dayNum);
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

/** Monday of the week (Monday to Sunday) of a day. */
export const mondayOf = (dayNum: number) => dayNum - weekdayOfDayNum(dayNum);

/** ISO 8601 week of a day: weeks start on Monday and belong to the year of their Thursday. */
export function isoWeekOf(dayNum: number): { year: number; week: number; monday: number } {
  const monday = mondayOf(dayNum);
  const thursday = monday + 3;
  const year = civilOfDayNum(thursday).year;
  return { year, week: Math.floor((thursday - dayNumOfCivil(year, 1, 1)) / 7) + 1, monday };
}

/** First and last day of a month. */
export function monthRange(year: number, month: number): DayRange {
  return { from: dayNumOfCivil(year, month, 1), to: dayNumOfCivil(year, month + 1, 1) - 1 };
}

/** First and last day of a year. */
export function yearRange(year: number): DayRange {
  return { from: dayNumOfCivil(year, 1, 1), to: dayNumOfCivil(year, 12, 31) };
}

/**
 * The days of a period within the history (D-50): the period's bounds (01 §3), clipped to the history of the
 * dataset (from its first viewing to the day of the backup). null when they do not meet. The other filters do
 * not change it: it is the base of the averages and the axis of the figures of time.
 */
export function periodRange(prepared: PreparedDataset, period: Period, today: string): DayRange | null {
  const { history } = prepared;
  if (history === null) return null;
  const bounds = periodBounds(period, today);
  const from = Math.max(history.from, bounds?.from ?? history.from);
  const to = Math.min(history.to, bounds?.to ?? history.to);
  return from <= to ? { from, to } : null;
}

/** Viewings and watched seconds of a set of viewings, day by day over a range of days. */
export type DailySeries = {
  range: DayRange;
  /** Per day of the range (index = day − range.from). */
  viewings: Int32Array;
  watchedS: Float64Array;
  /** Days with at least one viewing. */
  activeDays: number;
  /** Sums over the range. */
  totalViewings: number;
  totalWatchedS: number;
};

/** The daily series of `indices` over `range`; viewings outside the range are left out. */
export function dailySeries(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  range: DayRange,
): DailySeries {
  const length = rangeLength(range);
  const viewings = new Int32Array(length);
  const watchedS = new Float64Array(length);
  let totalViewings = 0;
  let totalWatchedS = 0;
  for (const index of indices) {
    const position = (prepared.dayNum[index] as number) - range.from;
    if (position < 0 || position >= length) continue;
    const seconds = watched[index] as number;
    viewings[position] = (viewings[position] as number) + 1;
    watchedS[position] = (watchedS[position] as number) + seconds;
    totalViewings++;
    totalWatchedS += seconds;
  }
  let activeDays = 0;
  for (const count of viewings) if (count > 0) activeDays++;
  return { range, viewings, watchedS, activeDays, totalViewings, totalWatchedS };
}

export type DayTotals = { dayNum: number; viewings: number; watchedS: number };

/** The days with the most viewings and with the most watched time (the earliest on a tie); null when none. */
export function busiestDays(daily: DailySeries): { byViewings: DayTotals; byWatched: DayTotals } | null {
  let byViewings = -1;
  let byWatched = -1;
  for (let position = 0; position < daily.viewings.length; position++) {
    if ((daily.viewings[position] as number) === 0) continue;
    if (byViewings < 0 || (daily.viewings[position] as number) > (daily.viewings[byViewings] as number)) {
      byViewings = position;
    }
    if (byWatched < 0 || (daily.watchedS[position] as number) > (daily.watchedS[byWatched] as number)) {
      byWatched = position;
    }
  }
  if (byViewings < 0) return null;
  const at = (position: number): DayTotals => ({
    dayNum: daily.range.from + position,
    viewings: daily.viewings[position] as number,
    watchedS: daily.watchedS[position] as number,
  });
  return { byViewings: at(byViewings), byWatched: at(byWatched) };
}

/** Length of the average year and month, in days (D-50). */
export const DAYS_PER_YEAR = 365.25;
export const DAYS_PER_MONTH = DAYS_PER_YEAR / 12;

export type Rates = {
  perDay: number;
  /** Per day with at least one viewing; null without any. */
  perActiveDay: number | null;
  perMonth: number;
  perYear: number;
};

export type Averages = {
  /** Base: days of the period (within the history), in average months and years too. */
  days: number;
  months: number;
  years: number;
  activeDays: number;
  /** Viewings (a video watched again another day counts again) and watched seconds. */
  viewings: Rates;
  watchedS: Rates;
};

/**
 * Averages per day, month and year (D-50): totals divided by the days of the period (`periodRange`), in
 * average months (30.44 days) and years (365.25 days); per active day too. null when the period has no day.
 */
export function averages(
  totals: { viewings: number; watchedS: number },
  days: number,
  activeDays: number,
): Averages | null {
  if (days <= 0) return null;
  const rates = (total: number): Rates => ({
    perDay: total / days,
    perActiveDay: activeDays === 0 ? null : total / activeDays,
    perMonth: (total / days) * DAYS_PER_MONTH,
    perYear: (total / days) * DAYS_PER_YEAR,
  });
  return {
    days,
    months: days / DAYS_PER_MONTH,
    years: days / DAYS_PER_YEAR,
    activeDays,
    viewings: rates(totals.viewings),
    watchedS: rates(totals.watchedS),
  };
}

/**
 * Gone videos (01 §3) among the videos watched in a range of days. Only the period applies: the other filters
 * (minimal watched time, duration, gone videos left out) leave every gone video out by construction (D-50).
 */
export function goneVideos(
  prepared: PreparedDataset,
  range: DayRange | null,
): { gone: number; videos: number } {
  if (range === null) return { gone: 0, videos: 0 };
  const seen = new Uint8Array(prepared.dataset.videos.length);
  let videos = 0;
  let gone = 0;
  for (let index = 0; index < prepared.viewingCount; index++) {
    const day = prepared.dayNum[index] as number;
    if (day < range.from || day > range.to) continue;
    const video = prepared.video[index] as number;
    if (seen[video] === 1) continue;
    seen[video] = 1;
    videos++;
    if (prepared.videoGone[video] === 1) gone++;
  }
  return { gone, videos };
}
