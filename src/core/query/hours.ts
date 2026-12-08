/**
 * Hours, days of the week and sessions (docs/05-CATALOGUE.md §4, P3; D-56 to D-60): the coverage of the hour,
 * the viewings and watched time by hour, by day of the week and by both, the activity range of a journée and the
 * sessions. Pure; they read the precomputed columns of `prepareDataset` (local day, hour, minute, day of the week,
 * instant of the first opening) and never parse a date (D-19).
 *
 * Only the viewings whose hour is known enter what depends on the hour (D-13); the distribution by day of the
 * week needs no hour and takes every viewing.
 */
import { weekdayOfDayNum } from '../time.ts';
import type { DayRange } from './days.ts';
import type { PreparedDataset } from './prepare.ts';

/**
 * Hour at which a journée starts (D-56): a journée runs from 5 h to 5 h, local time; a viewing before 5 h
 * belongs to the journée of the day before. It applies to the activity range, the sessions and the rows of the
 * hour × day map only: the `day` of a viewing does not change.
 */
export const JOURNEE_START_HOUR = 5;

/** A viewing joins a session when it starts less than this after the session's estimated end (D-57). */
export const SESSION_GAP_MS = 30 * 60_000;

/** Below this coverage of the hour, the figures that depend on the hour warn (D-59). */
export const LOW_COVERAGE = 0.9;

/** The clock hours in the order of the journée: 5, 6, …, 23, 0, …, 4. */
export const JOURNEE_HOURS: readonly number[] = Array.from(
  { length: 24 },
  (_, position) => (position + JOURNEE_START_HOUR) % 24,
);

/** Position of a clock hour in the journée: 5 h → 0, …, 4 h → 23. */
export const journeeHour = (hour: number) => (hour - JOURNEE_START_HOUR + 24) % 24;

/** Day number of the journée of a viewing, from its local day number and hour. */
export const journeeDay = (dayNum: number, hour: number) => (hour < JOURNEE_START_HOUR ? dayNum - 1 : dayNum);

/** Day of the week (0 = Monday) of the journée of a viewing, from the day of the week of its local day. */
export const journeeWeekday = (weekday: number, hour: number) =>
  hour < JOURNEE_START_HOUR ? (weekday + 6) % 7 : weekday;

export type HourCoverage = {
  /** Viewings of the set, and those whose hour is known. */
  viewings: number;
  known: number;
  /** known ÷ viewings; null without any viewing. */
  share: number | null;
  /** The share is below LOW_COVERAGE. */
  low: boolean;
};

const coverageOf = (viewings: number, known: number): HourCoverage => {
  const share = viewings === 0 ? null : known / viewings;
  return { viewings, known, share, low: share !== null && share < LOW_COVERAGE };
};

/** Coverage of the hour (01 §3) among a set of viewings. */
export function hourCoverage(prepared: PreparedDataset, indices: Uint32Array): HourCoverage {
  let known = 0;
  for (const index of indices) if ((prepared.hour[index] as number) >= 0) known++;
  return coverageOf(indices.length, known);
}

/** Viewings and watched seconds per bucket. */
export type Counts = { viewings: Int32Array; watchedS: Float64Array };

const counts = (length: number): Counts => ({
  viewings: new Int32Array(length),
  watchedS: new Float64Array(length),
});

const add = (target: Counts, position: number, seconds: number) => {
  target.viewings[position] = (target.viewings[position] as number) + 1;
  target.watchedS[position] = (target.watchedS[position] as number) + seconds;
};

export type HourProfile = {
  coverage: HourCoverage;
  /** Per clock hour (0–23): the viewings whose hour is known; their watched time goes to their first hour. */
  byHour: Counts;
  /**
   * Per day of the week of the journée (row, 0 = Monday) and clock hour: position row × 24 + hour. The night
   * from Friday to Saturday at 1 h is on Friday's row.
   */
  grid: Counts;
  /** Per day of the week (0 = Monday) of the local day: every viewing, with or without its hour. */
  byWeekday: Counts;
};

/** Hour, day of the week and hour × day of a set of viewings, in one pass. */
export function hourProfile(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): HourProfile {
  const byHour = counts(24);
  const grid = counts(7 * 24);
  const byWeekday = counts(7);
  let known = 0;
  for (const index of indices) {
    const seconds = watched[index] as number;
    const weekday = prepared.weekday[index] as number;
    add(byWeekday, weekday, seconds);
    const hour = prepared.hour[index] as number;
    if (hour < 0) continue;
    known++;
    add(byHour, hour, seconds);
    add(grid, journeeWeekday(weekday, hour) * 24 + hour, seconds);
  }
  return { coverage: coverageOf(indices.length, known), byHour, grid, byWeekday };
}

/** How many days of each day of the week (0 = Monday) a range of days has: the base of the averages per weekday. */
export function weekdayCounts(range: DayRange | null): Int32Array {
  const result = new Int32Array(7);
  if (range === null) return result;
  const length = range.to - range.from + 1;
  const weeks = Math.floor(length / 7);
  for (let weekday = 0; weekday < 7; weekday++) result[weekday] = weeks;
  for (let dayNum = range.from + weeks * 7; dayNum <= range.to; dayNum++) {
    const weekday = weekdayOfDayNum(dayNum);
    result[weekday] = (result[weekday] as number) + 1;
  }
  return result;
}

/**
 * The viewings of a set whose hour is known, by first opening (then by their order in the set). The dataset's
 * order (day, then first opening) already is; sorted again only if it is not.
 */
function byFirstOpening(prepared: PreparedDataset, indices: Uint32Array): Uint32Array {
  const known = new Uint32Array(indices.length);
  let count = 0;
  let sorted = true;
  let previous = Number.NEGATIVE_INFINITY;
  for (const index of indices) {
    if ((prepared.hour[index] as number) < 0) continue;
    const at = prepared.atMs[index] as number;
    if (at < previous) sorted = false;
    previous = at;
    known[count++] = index;
  }
  const result = known.slice(0, count);
  if (sorted) return result;
  return Uint32Array.from(
    [...result].sort((a, b) => (prepared.atMs[a] as number) - (prepared.atMs[b] as number) || a - b),
  );
}

/** The activity range of the journées of a set of viewings (D-58). */
export type ActivityRanges = {
  /** Journées with at least one viewing whose hour is known. */
  journees: number;
  /**
   * Sums over those journées of their range (from the first opening to the latest estimated end: opening plus
   * watched time) and of the watched time of their viewings whose hour is known.
   */
  rangeS: number;
  watchedS: number;
  /** Journées whose watched time exceeds their range: videos that overlap, each counted whole. */
  overFull: number;
};

export function activityRanges(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): ActivityRanges {
  const journees = new Map<number, { start: number; end: number; watchedS: number }>();
  for (const index of indices) {
    const hour = prepared.hour[index] as number;
    if (hour < 0) continue;
    const key = journeeDay(prepared.dayNum[index] as number, hour);
    const seconds = watched[index] as number;
    const start = prepared.atMs[index] as number;
    const end = start + seconds * 1000;
    const journee = journees.get(key);
    if (journee === undefined) {
      journees.set(key, { start, end, watchedS: seconds });
    } else {
      if (start < journee.start) journee.start = start;
      if (end > journee.end) journee.end = end;
      journee.watchedS += seconds;
    }
  }
  let rangeS = 0;
  let watchedS = 0;
  let overFull = 0;
  for (const journee of journees.values()) {
    const range = (journee.end - journee.start) / 1000;
    rangeS += range;
    watchedS += journee.watchedS;
    if (journee.watchedS > range) overFull++;
  }
  return { journees: journees.size, rangeS, watchedS, overFull };
}

/** A session (D-57): viewings whose hour is known, each starting less than 30 min after the estimated end so far. */
export type Session = {
  /** Indices of its first and last viewing, by first opening. */
  first: number;
  last: number;
  viewings: number;
  /** Its first opening and its latest estimated end (opening plus watched time), in ms. */
  start: number;
  end: number;
  watchedS: number;
};

/** Duration of a session in seconds: from its first opening to its latest estimated end. */
export const sessionDurationS = (session: Session) => (session.end - session.start) / 1000;

/** The sessions of a set of viewings, in order; the viewings without an hour are left out. */
export function sessions(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  gapMs = SESSION_GAP_MS,
): Session[] {
  const result: Session[] = [];
  let current: Session | null = null;
  for (const index of byFirstOpening(prepared, indices)) {
    const seconds = watched[index] as number;
    const start = prepared.atMs[index] as number;
    const end = start + seconds * 1000;
    if (current !== null && start - current.end < gapMs) {
      current.last = index;
      current.viewings++;
      current.watchedS += seconds;
      if (end > current.end) current.end = end;
    } else {
      current = { first: index, last: index, viewings: 1, start, end, watchedS: seconds };
      result.push(current);
    }
  }
  return result;
}

/**
 * The place of each viewing in the sessions of a set (D-57), for the discovery paths (P5): per viewing index,
 * its session (−1: no hour, or not in the set) and the viewing just before it in its session (−1: the first);
 * per session, its number of viewings. Same sessions as sessions().
 */
export type SessionLinks = { session: Int32Array; previous: Int32Array; sizes: number[] };

export function sessionLinks(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  gapMs = SESSION_GAP_MS,
): SessionLinks {
  const session = new Int32Array(prepared.viewingCount).fill(-1);
  const previous = new Int32Array(prepared.viewingCount).fill(-1);
  const sizes: number[] = [];
  let end = Number.NEGATIVE_INFINITY;
  let last = -1;
  for (const index of byFirstOpening(prepared, indices)) {
    const start = prepared.atMs[index] as number;
    const finish = start + (watched[index] as number) * 1000;
    if (last >= 0 && start - end < gapMs) {
      previous[index] = last;
      sizes[sizes.length - 1] = (sizes[sizes.length - 1] as number) + 1;
      if (finish > end) end = finish;
    } else {
      sizes.push(1);
      end = finish;
    }
    session[index] = sizes.length - 1;
    last = index;
  }
  return { session, previous, sizes };
}

/** Quantile `q` of sorted values, linearly interpolated. */
function quantile(sorted: Float64Array, q: number): number {
  const position = q * (sorted.length - 1);
  const low = Math.floor(position);
  const high = Math.ceil(position);
  const a = sorted[low] as number;
  return a + ((sorted[high] as number) - a) * (position - low);
}

export type SessionStats = {
  count: number;
  /** Sessions of a single viewing. */
  single: number;
  /** Duration in seconds: mean and median. */
  meanS: number;
  medianS: number;
  /**
   * Start, in minutes since the start of the journée (5 h): median and quartiles (half of the sessions start
   * between the two quartiles).
   */
  start: { q1: number; median: number; q3: number };
};

/** Figures of a list of sessions; null without any session. */
export function sessionStats(prepared: PreparedDataset, list: readonly Session[]): SessionStats | null {
  if (list.length === 0) return null;
  const durations = new Float64Array(list.length);
  const starts = new Float64Array(list.length);
  let single = 0;
  let total = 0;
  list.forEach((session, position) => {
    const duration = sessionDurationS(session);
    durations[position] = duration;
    total += duration;
    if (session.viewings === 1) single++;
    const hour = prepared.hour[session.first] as number;
    starts[position] = journeeHour(hour) * 60 + (prepared.minute[session.first] as number);
  });
  durations.sort();
  starts.sort();
  return {
    count: list.length,
    single,
    meanS: total / list.length,
    medianS: quantile(durations, 0.5),
    start: { q1: quantile(starts, 0.25), median: quantile(starts, 0.5), q3: quantile(starts, 0.75) },
  };
}

/** The `count` longest sessions, the earliest first on a tie (one pass: the list is in order of start). */
export function longestSessions(list: readonly Session[], count: number): Session[] {
  const top: Session[] = [];
  if (count <= 0) return top;
  for (const session of list) {
    const duration = session.end - session.start;
    const lastTop = top[top.length - 1];
    if (top.length === count && lastTop !== undefined && duration <= lastTop.end - lastTop.start) continue;
    // Insert after every session at least as long: the earlier one stays first on a tie.
    let position = top.length;
    while (position > 0) {
      const before = top[position - 1] as Session;
      if (before.end - before.start >= duration) break;
      position--;
    }
    top.splice(position, 0, session);
    if (top.length > count) top.pop();
  }
  return top;
}

/** Clock time of a number of minutes since the start of the journée: { hour, minute }. */
export function journeeClock(minutes: number): { hour: number; minute: number } {
  const rounded = Math.round(minutes);
  return {
    hour: (Math.floor(rounded / 60) + JOURNEE_START_HOUR) % 24,
    minute: rounded % 60,
  };
}
