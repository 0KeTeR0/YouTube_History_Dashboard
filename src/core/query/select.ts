/**
 * Watched time of every viewing, then the viewings kept by the global filters (docs/01-ARCHITECTURE.md §2.3,
 * docs/05-CATALOGUE.md §1). Computed once per change of the settings or filters; every figure aggregates this
 * selection. Pure: `today` is given by the caller (local day, for the period `last12`).
 */
import type { Filters, Period, WatchTimeSettings } from '../settings.ts';
import { dayNumOf } from '../time.ts';
import { watchedSeconds } from '../watch-time.ts';
import type { PreparedDataset } from './prepare.ts';

/** Watched seconds of every viewing (index-aligned with the dataset's viewings), per D-18 and the settings. */
export function computeWatched(prepared: PreparedDataset, settings: WatchTimeSettings): Float64Array {
  const watched = new Float64Array(prepared.viewingCount);
  for (let index = 0; index < prepared.viewingCount; index++) {
    const video = prepared.video[index] as number;
    const duration = prepared.videoDuration[video] as number;
    const bar = prepared.bar[index] as number;
    watched[index] = watchedSeconds(
      Number.isNaN(duration) ? null : duration,
      Number.isNaN(bar) ? null : bar,
      settings,
    );
  }
  return watched;
}

const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();

/**
 * Day-number bounds of a period, both included; null = every day. `last12`: from the day after the same day a
 * year earlier (29 February: 28 February) to `today`.
 */
export function periodBounds(period: Period, today: string): { from: number; to: number } | null {
  switch (period.kind) {
    case 'all':
      return null;
    case 'year':
      return {
        from: Date.UTC(period.year, 0, 1) / 86_400_000,
        to: Date.UTC(period.year, 11, 31) / 86_400_000,
      };
    case 'range':
      return { from: dayNumOf(period.from), to: dayNumOf(period.to) };
    case 'last12': {
      const year = Number(today.slice(0, 4)) - 1;
      const month = Number(today.slice(5, 7));
      const day = Math.min(Number(today.slice(8, 10)), daysInMonth(year, month));
      return { from: Date.UTC(year, month - 1, day) / 86_400_000 + 1, to: dayNumOf(today) };
    }
  }
}

/**
 * Indices of the viewings kept by the filters, in the dataset's order (by day). `watched` comes from
 * computeWatched() with the current settings.
 */
export function selectViewings(
  prepared: PreparedDataset,
  watched: Float64Array,
  filters: Filters,
  today: string,
): Uint32Array {
  const bounds = periodBounds(filters.period, today);
  const from = bounds?.from ?? Number.NEGATIVE_INFINITY;
  const to = bounds?.to ?? Number.POSITIVE_INFINITY;
  const minDuration = filters.durationS?.min ?? null;
  const maxDuration = filters.durationS?.max ?? null;
  const durationFilter = minDuration !== null || maxDuration !== null;
  const { minWatchedS, includeGone } = filters;
  const kept = new Uint32Array(prepared.viewingCount);
  let count = 0;
  for (let index = 0; index < prepared.viewingCount; index++) {
    const day = prepared.dayNum[index] as number;
    if (day < from || day > to) continue;
    const video = prepared.video[index] as number;
    if (!includeGone && prepared.videoGone[video] === 1) continue;
    if (durationFilter) {
      const duration = prepared.videoDuration[video] as number;
      if (Number.isNaN(duration)) continue;
      if (minDuration !== null && duration < minDuration) continue;
      if (maxDuration !== null && duration > maxDuration) continue;
    }
    if ((watched[index] as number) < minWatchedS) continue;
    kept[count++] = index;
  }
  return kept.slice(0, count);
}
