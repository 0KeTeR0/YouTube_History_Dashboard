/**
 * Bar of each viewing (docs/01-ARCHITECTURE.md §3, D-17, edge cases fixed by D-33).
 *
 * A progress observation row of the backup holds one value seen from `observedAt` (first seen) to
 * `confirmedAt` (last seen again): each of these two instants is a READING of the bar. A reading belongs to the
 * last viewing of the video that precedes it, by local day: a reading on day D belongs to the viewing of day D
 * when there is one, whatever the hour (a viewing is a video × a day, and its first exact opening may come after
 * a phone viewing of the same morning), otherwise to the last viewing before D. A viewing takes the value of the
 * most recent reading that belongs to it (ties: the higher row id); without any reading, it is "without bar"
 * (D-09). A reading of `null` (YouTube showed no bar) makes the viewing "without bar" too.
 *
 * Value of a row: `percent`; else, for a player's row with a position, position / duration × 100 (the row's
 * duration, else the video's), at most 100; a position without any known duration gives no value and the row
 * is ignored.
 */

/** One reading of the bar. */
export type Reading = {
  /** Instant, ms since the epoch. */
  ms: number;
  /** Local day number of the instant. */
  dayNum: number;
  /** Row id: the later row wins a tie. */
  id: number;
  /** 0–100, or null when YouTube showed no bar. */
  value: number | null;
};

type ObservationValueInput = {
  percent: number | null;
  positionS: number | null;
  durationS: number | null;
};

/**
 * Value of an observation row: its percent, else its position over the duration; `undefined` when the row says
 * nothing usable (a position without any duration). tools/verify.ts writes the same formula on its own.
 */
export function observationValue(
  row: ObservationValueInput,
  videoDurationS: number | null,
): number | null | undefined {
  if (row.percent !== null) return row.percent;
  if (row.positionS === null) return null;
  const duration = row.durationS ?? videoDurationS;
  if (duration === null || duration <= 0) return undefined;
  return Math.min(100, (row.positionS / duration) * 100);
}

/** Is `a` more recent than `b` (instant, then row id)? */
const isLater = (a: Reading, b: Reading) => a.ms > b.ms || (a.ms === b.ms && a.id > b.id);

export type BarAttribution = {
  /** Bar of each viewing, in the order of `viewingDayNums`; null = without bar. */
  bars: (number | null)[];
  /** Value of the most recent reading of the video (null: none, or no bar shown). */
  lastBar: number | null;
  /** Readings older than the first viewing: nothing to describe. */
  unattributed: number;
};

/**
 * Attributes the readings of one video to its viewings. `viewingDayNums` are the day numbers of the video's
 * viewings, strictly increasing (one viewing per video and day).
 */
export function attributeBars(
  viewingDayNums: readonly number[],
  readings: readonly Reading[],
): BarAttribution {
  const best: (Reading | undefined)[] = new Array(viewingDayNums.length).fill(undefined);
  let latest: Reading | undefined;
  let unattributed = 0;
  for (const reading of readings) {
    if (latest === undefined || isLater(reading, latest)) latest = reading;
    // Last viewing whose day is on or before the reading's day (binary search).
    let low = 0;
    let high = viewingDayNums.length - 1;
    let index = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if ((viewingDayNums[middle] as number) <= reading.dayNum) {
        index = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    if (index < 0) {
      unattributed++;
      continue;
    }
    const current = best[index];
    if (current === undefined || isLater(reading, current)) best[index] = reading;
  }
  return {
    bars: best.map((reading) => reading?.value ?? null),
    lastBar: latest?.value ?? null,
    unattributed,
  };
}
