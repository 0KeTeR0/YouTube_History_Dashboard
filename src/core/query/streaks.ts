/**
 * Streaks and pauses (docs/05-CATALOGUE.md §4; D-50): runs of consecutive days with at least one viewing, and
 * of consecutive days without any, over the period within the history. A run cut by a bound of the period only
 * counts its part inside; nothing comes before the first viewing of the history; a pause that lasts until the
 * day of the backup counts, as ongoing. Pure; day numbers only (D-19).
 */
import type { DailySeries, DayRange } from './days.ts';

export type Run = {
  from: number;
  to: number;
  days: number;
  /** Starts on the first day of the period, which is not the first day of the history (it may be longer). */
  cutAtStart: boolean;
  /** Ends on the last day of the period, which is not the day of the backup (it may go on). */
  cutAtEnd: boolean;
  /** Ends on the day of the backup: still going on. */
  ongoing: boolean;
};

export type Streaks = {
  /** Longest first; on a tie, the earliest first. */
  streaks: Run[];
  pauses: Run[];
};

const byLength = (a: Run, b: Run) => b.days - a.days || a.from - b.from;

/**
 * Streaks and pauses of a daily series (its range: the period within the history), the `count` longest of
 * each; `history` tells whether a run touching a bound of the period is cut by it or ongoing.
 */
export function streaks(daily: DailySeries, history: DayRange, count = 5): Streaks {
  const { from, to } = daily.range;
  const run = (start: number, end: number): Run => ({
    from: start,
    to: end,
    days: end - start + 1,
    cutAtStart: start === from && from > history.from,
    cutAtEnd: end === to && to < history.to,
    ongoing: end === history.to,
  });
  const active: Run[] = [];
  const idle: Run[] = [];
  let start = from;
  let state = (daily.viewings[0] as number) > 0;
  for (let dayNum = from + 1; dayNum <= to + 1; dayNum++) {
    const next = dayNum <= to && (daily.viewings[dayNum - from] as number) > 0;
    if (dayNum <= to && next === state) continue;
    (state ? active : idle).push(run(start, dayNum - 1));
    start = dayNum;
    state = next;
  }
  return { streaks: active.sort(byLength).slice(0, count), pauses: idle.sort(byLength).slice(0, count) };
}
