/**
 * Classes of the distributions of the videos page (docs/05-CATALOGUE.md §7, D-64): duration of the videos, age
 * of a video when watched, bar of a viewing; and the distribution of a set of viewings over such classes, in
 * total and year by year. Each class is a range that a slice of the same kind designates (`duration`, `age`,
 * `bar`). Pure; numbers only (D-19).
 */
import type { PreparedDataset } from './prepare.ts';

/** A range of values: `min` excluded and `max` included for durations and bars; both included for ages. */
export type ClassRange = { min: number | null; max: number | null };

/**
 * Durations, in seconds, `min` < duration ≤ `max`: 1 min or less, 1–4, 4–10, 10–15, 15–20, 20–30, 30–60 min,
 * 1–3 h, more than 3 h (beyond the default cap, D-09).
 */
export const DURATION_CLASSES: readonly ClassRange[] = [
  { min: null, max: 60 },
  { min: 60, max: 240 },
  { min: 240, max: 600 },
  { min: 600, max: 900 },
  { min: 900, max: 1200 },
  { min: 1200, max: 1800 },
  { min: 1800, max: 3600 },
  { min: 3600, max: 10_800 },
  { min: 10_800, max: null },
];

/**
 * Ages at viewing, in days, `min` ≤ age ≤ `max`: before the publication (a premiere, a video published again),
 * the same day, 1 day, 2 days, 3–7 days, 8–30 days, 1–3 months, 3–6 months, 6–12 months, 1–2 years, 2–5 years,
 * 5 years or more.
 */
export const AGE_CLASSES: readonly ClassRange[] = [
  { min: null, max: -1 },
  { min: 0, max: 0 },
  { min: 1, max: 1 },
  { min: 2, max: 2 },
  { min: 3, max: 7 },
  { min: 8, max: 30 },
  { min: 31, max: 91 },
  { min: 92, max: 182 },
  { min: 183, max: 365 },
  { min: 366, max: 730 },
  { min: 731, max: 1826 },
  { min: 1827, max: null },
];

/** Bars, `min` < bar ≤ `max`, by tens: "10 %" means from 0 to 10 % (01 §3). */
export const BAR_CLASSES: readonly ClassRange[] = Array.from({ length: 10 }, (_, index) => ({
  min: index === 0 ? null : index * 10,
  max: (index + 1) * 10,
}));

/** Whether `value` lies in a range whose lower bound is excluded (durations, bars). */
export function inOpenClosed(range: ClassRange, value: number): boolean {
  return (range.min === null || value > range.min) && (range.max === null || value <= range.max);
}

/** Whether `value` lies in a range whose bounds are both included (ages). */
export function inClosed(range: ClassRange, value: number): boolean {
  return (range.min === null || value >= range.min) && (range.max === null || value <= range.max);
}

/** Index of the duration class of a duration in seconds. */
export function durationClass(seconds: number): number {
  for (let index = 0; index < DURATION_CLASSES.length - 1; index++) {
    if (seconds <= ((DURATION_CLASSES[index] as ClassRange).max as number)) return index;
  }
  return DURATION_CLASSES.length - 1;
}

/** Index of the age class of an age in days. */
export function ageClass(days: number): number {
  for (let index = 0; index < AGE_CLASSES.length - 1; index++) {
    if (days <= ((AGE_CLASSES[index] as ClassRange).max as number)) return index;
  }
  return AGE_CLASSES.length - 1;
}

/** Index of the class of a bar (0–100): 0 for "0 to 10 %", 9 for "90 to 100 %". */
export function barClass(bar: number): number {
  return Math.min(9, Math.max(0, Math.ceil(bar / 10) - 1));
}

/** What a distribution sorts: the duration of the viewed video, its age at viewing, or the bar of the viewing. */
export type Dimension = 'duration' | 'age' | 'bar';

export const CLASSES: Record<Dimension, readonly ClassRange[]> = {
  duration: DURATION_CLASSES,
  age: AGE_CLASSES,
  bar: BAR_CLASSES,
};

/**
 * The class of each viewing of `indices` for a dimension (index-aligned with `indices`); -1 when it has none
 * (unknown duration or date, no bar). Plain loops: no closure per viewing (D-21, 200 ms).
 */
function classesOf(prepared: PreparedDataset, indices: Uint32Array, dimension: Dimension): Int8Array {
  const classes = new Int8Array(indices.length);
  const { video, videoDuration, videoPublished, dayNum, bar } = prepared;
  for (let position = 0; position < indices.length; position++) {
    const index = indices[position] as number;
    let k = -1;
    if (dimension === 'bar') {
      const value = bar[index] as number;
      if (!Number.isNaN(value)) k = barClass(value);
    } else if (dimension === 'duration') {
      const seconds = videoDuration[video[index] as number] as number;
      if (!Number.isNaN(seconds)) k = durationClass(seconds);
    } else {
      const published = videoPublished[video[index] as number] as number;
      if (!Number.isNaN(published)) k = ageClass((dayNum[index] as number) - published);
    }
    classes[position] = k;
  }
  return classes;
}

export type Distribution = {
  dimension: Dimension;
  /** Per class: viewings and watched seconds. */
  viewings: Int32Array;
  watchedS: Float64Array;
  /** Viewings that have a class (a known duration, a known date, a bar), and those that do not. */
  classified: number;
  unclassified: number;
  /** Years of the classified viewings, ascending, and per year × class (row-major) viewings and watched seconds. */
  years: number[];
  byYear: { viewings: Int32Array; watchedS: Float64Array };
};

/** The distribution of `indices` over the classes of `dimension`, in total and year by year. */
export function distribution(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  dimension: Dimension,
): Distribution {
  const count = CLASSES[dimension].length;
  const classes = classesOf(prepared, indices, dimension);
  const viewings = new Int32Array(count);
  const watchedS = new Float64Array(count);
  let firstYear = Number.POSITIVE_INFINITY;
  let lastYear = Number.NEGATIVE_INFINITY;
  let unclassified = 0;
  for (let position = 0; position < indices.length; position++) {
    const k = classes[position] as number;
    if (k < 0) {
      unclassified++;
      continue;
    }
    const index = indices[position] as number;
    viewings[k] = (viewings[k] as number) + 1;
    watchedS[k] = (watchedS[k] as number) + (watched[index] as number);
    const year = prepared.year[index] as number;
    if (year < firstYear) firstYear = year;
    if (year > lastYear) lastYear = year;
  }
  const classified = indices.length - unclassified;
  const years =
    classified === 0
      ? []
      : Array.from({ length: lastYear - firstYear + 1 }, (_, offset) => firstYear + offset);
  const byYear = {
    viewings: new Int32Array(years.length * count),
    watchedS: new Float64Array(years.length * count),
  };
  for (let position = 0; position < indices.length; position++) {
    const k = classes[position] as number;
    if (k < 0) continue;
    const index = indices[position] as number;
    const cell = ((prepared.year[index] as number) - firstYear) * count + k;
    byYear.viewings[cell] = (byYear.viewings[cell] as number) + 1;
    byYear.watchedS[cell] = (byYear.watchedS[cell] as number) + (watched[index] as number);
  }
  return { dimension, viewings, watchedS, classified, unclassified, years, byYear };
}

/** The `k`-th smallest of `values[0..count)` (0-based), by quickselect: in place, linear on average. */
function select(values: Float64Array, count: number, k: number): number {
  let low = 0;
  let high = count - 1;
  while (low < high) {
    const pivot = values[(low + high) >> 1] as number;
    let i = low;
    let j = high;
    while (i <= j) {
      while ((values[i] as number) < pivot) i++;
      while ((values[j] as number) > pivot) j--;
      if (i <= j) {
        const swap = values[i] as number;
        values[i] = values[j] as number;
        values[j] = swap;
        i++;
        j--;
      }
    }
    if (k <= j) high = j;
    else if (k >= i) low = i;
    else return values[k] as number;
  }
  return values[k] as number;
}

/**
 * Median of a value over a set of viewings (NaN values left out): the duration of the viewed videos, their age
 * at viewing. null when no viewing has the value.
 */
export function medianOf(
  prepared: PreparedDataset,
  indices: Uint32Array,
  dimension: 'duration' | 'age',
): number | null {
  const values = new Float64Array(indices.length);
  let count = 0;
  for (const index of indices) {
    const video = prepared.video[index] as number;
    const value =
      dimension === 'duration'
        ? (prepared.videoDuration[video] as number)
        : (prepared.dayNum[index] as number) - (prepared.videoPublished[video] as number);
    if (!Number.isNaN(value)) values[count++] = value;
  }
  if (count === 0) return null;
  const middle = count >> 1;
  // Quickselect, not a sort (D-21, 200 ms): the upper middle, then for an even count the largest below it.
  const upper = select(values, count, middle);
  if (count % 2 === 1) return upper;
  let lower = Number.NEGATIVE_INFINITY;
  for (let index = 0; index < middle; index++)
    if ((values[index] as number) > lower) lower = values[index] as number;
  return (lower + upper) / 2;
}
