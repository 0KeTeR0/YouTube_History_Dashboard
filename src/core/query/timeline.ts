/**
 * The zoomable timeline (docs/05-CATALOGUE.md §4): viewings and watched time by day, ISO week or month over
 * the period (within the history), buckets without viewing included. Pure; day numbers only (D-19).
 */
import { civilOfDayNum, type DailySeries, dayNumOfCivil, isoWeekOf, mondayOf } from './days.ts';

export type Granularity = 'day' | 'week' | 'month';

export type TimelineBucket = {
  /** First day of the bucket: the day, the Monday of the week, the 1st of the month (may precede the period). */
  start: number;
  /** Last day of the bucket (may follow the period). */
  end: number;
  /** ISO week (weeks) or month (months) of the bucket. */
  year: number;
  /** Week number (weeks), month 1–12 (months), 0 (days). */
  number: number;
  viewings: number;
  watchedS: number;
};

/** The granularity shown first: months beyond two years, weeks beyond four months, otherwise days. */
export function defaultGranularity(days: number): Granularity {
  if (days > 730) return 'month';
  if (days > 120) return 'week';
  return 'day';
}

/** Buckets of a daily series (its range: the period within the history), from its first day to its last. */
export function timelineBuckets(daily: DailySeries, granularity: Granularity): TimelineBucket[] {
  const buckets: TimelineBucket[] = [];
  const { from, to } = daily.range;
  let current: TimelineBucket | null = null;
  let currentEnd = Number.NEGATIVE_INFINITY;
  for (let dayNum = from; dayNum <= to; dayNum++) {
    if (current === null || dayNum > currentEnd) {
      if (granularity === 'day') {
        currentEnd = dayNum;
        current = {
          start: dayNum,
          end: currentEnd,
          year: civilOfDayNum(dayNum).year,
          number: 0,
          viewings: 0,
          watchedS: 0,
        };
      } else if (granularity === 'week') {
        const week = isoWeekOf(dayNum);
        currentEnd = mondayOf(dayNum) + 6;
        current = {
          start: week.monday,
          end: currentEnd,
          year: week.year,
          number: week.week,
          viewings: 0,
          watchedS: 0,
        };
      } else {
        const { year, month } = civilOfDayNum(dayNum);
        currentEnd = dayNumOfCivil(year, month + 1, 1) - 1;
        current = {
          start: dayNumOfCivil(year, month, 1),
          end: currentEnd,
          year,
          number: month,
          viewings: 0,
          watchedS: 0,
        };
      }
      buckets.push(current);
    }
    const position = dayNum - from;
    current.viewings += daily.viewings[position] as number;
    current.watchedS += daily.watchedS[position] as number;
  }
  return buckets;
}
