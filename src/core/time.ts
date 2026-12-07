/**
 * Dates and time zone (docs/01-ARCHITECTURE.md §3, D-16, D-19, D-28). The local day of a viewing is its day in a
 * FIXED time zone, Europe/Paris, written in the dataset; never the system's. The preparation computes every
 * date field once (day, day number, year, month, weekday, hour, minute); the interface never parses a date in
 * its computations.
 *
 * `localDay` is copied from YT-Historian `src/core/dates.ts`, commit fc9ade9 (05/12/2026) (D-26).
 */

/** Time zone of the local day (D-28). */
export const TIME_ZONE = 'Europe/Paris';

export const DAY_MS = 86_400_000;

const DAY_STRING_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Local calendar day ('YYYY-MM-DD') of an instant (ISO string or ms) in `timeZone`. */
export function localDay(instant: string | number | Date, timeZone: string): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(typeof instant === 'string' ? new Date(instant) : instant);
}

/** Day number of a 'YYYY-MM-DD' day: days since 1970-01-01 (0). Throws on a malformed day. */
export function dayNumOf(day: string): number {
  const match = DAY_STRING_RE.exec(day);
  if (match === null) throw new Error(`Not a day: ${day}`);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])) / DAY_MS;
}

/** 'YYYY-MM-DD' of a day number. */
export function dayOfNum(dayNum: number): string {
  return new Date(dayNum * DAY_MS).toISOString().slice(0, 10);
}

/** Day of the week of a day number: 0 = Monday … 6 = Sunday (1970-01-01 was a Thursday). */
export function weekdayOfDayNum(dayNum: number): number {
  return (((dayNum + 3) % 7) + 7) % 7;
}

/** Precomputed fields of a local day (D-19). */
export type DayFields = {
  day: string;
  /** Days since 1970-01-01. */
  dayNum: number;
  year: number;
  /** 1–12. */
  month: number;
  /** 0 = Monday … 6 = Sunday. */
  weekday: number;
};

/** Fields of a 'YYYY-MM-DD' day (already a local day). */
export function dayFields(day: string): DayFields {
  const dayNum = dayNumOf(day);
  return {
    day,
    dayNum,
    year: Number(day.slice(0, 4)),
    month: Number(day.slice(5, 7)),
    weekday: weekdayOfDayNum(dayNum),
  };
}

/** Precomputed fields of an instant in the local time zone (D-19). */
export type InstantFields = DayFields & {
  /** 0–23. */
  hour: number;
  /** 0–59. */
  minute: number;
};

/**
 * A reader of the local fields of instants in `timeZone`, sharing one formatter (the preparation reads tens of
 * thousands of instants). Throws on an invalid instant.
 */
export function instantFieldsReader(timeZone: string): (instant: string) => InstantFields {
  const format = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  return (instant) => {
    const ms = Date.parse(instant);
    if (Number.isNaN(ms)) throw new Error(`Not an instant: ${instant}`);
    const parts: Record<string, string> = {};
    for (const part of format.formatToParts(ms)) parts[part.type] = part.value;
    const day = `${parts.year}-${parts.month}-${parts.day}`;
    return { ...dayFields(day), hour: Number(parts.hour), minute: Number(parts.minute) };
  };
}
