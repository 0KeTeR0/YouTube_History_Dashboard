/**
 * Query layer (docs/01-ARCHITECTURE.md §2.3, D-21): dataset → watched time per viewing (settings) → viewings
 * kept by the global filters → slices → aggregates. Pure functions, shared by the interface and the tools.
 */
import type { Filters, WatchTimeSettings } from '../settings.ts';
import { type KeyFigures, keyFigures, keyFiguresByYear } from './key-figures.ts';
import type { PreparedDataset } from './prepare.ts';
import { computeWatched, selectViewings } from './select.ts';

export {
  type CalendarDay,
  type CalendarWindow,
  type ChannelMetric,
  calendarDays,
  calendarWindows,
  channelDays,
  type DayState,
  levelOf,
  levelThresholds,
  metricValue,
  topChannels,
} from './calendar.ts';
export { cloudRadii, packCircles } from './cloud.ts';
export {
  type Averages,
  averages,
  busiestDays,
  civilOfDayNum,
  DAYS_PER_MONTH,
  DAYS_PER_YEAR,
  type DailySeries,
  type DayRange,
  type DayTotals,
  dailySeries,
  dayNumOfCivil,
  dayString,
  goneVideos,
  isoWeekOf,
  mondayOf,
  monthRange,
  periodRange,
  type Rates,
  rangeLength,
  yearRange,
} from './days.ts';
export {
  type ActivityRanges,
  activityRanges,
  type Counts,
  type HourCoverage,
  type HourProfile,
  hourCoverage,
  hourProfile,
  JOURNEE_HOURS,
  JOURNEE_START_HOUR,
  journeeClock,
  journeeDay,
  journeeHour,
  journeeWeekday,
  LOW_COVERAGE,
  longestSessions,
  SESSION_GAP_MS,
  type Session,
  type SessionStats,
  sessionDurationS,
  sessionStats,
  sessions,
  weekdayCounts,
} from './hours.ts';
export { type KeyFigures, keyFigures, keyFiguresByYear } from './key-figures.ts';
export {
  type ChannelRow,
  channelRows,
  completion,
  type MonthlySeries,
  monthlySeries,
  type VideoRow,
  videoRows,
} from './lists.ts';
export { type PreparedDataset, prepareDataset } from './prepare.ts';
export { type ChannelRace, channelRace } from './race.ts';
export { computeWatched, periodBounds, selectViewings } from './select.ts';
export { applySlices, type Slice, SliceSchema } from './slice.ts';
export { type Run, type Streaks, streaks } from './streaks.ts';
export { defaultGranularity, type Granularity, type TimelineBucket, timelineBuckets } from './timeline.ts';

export type Selection = {
  /** Watched seconds of every viewing of the dataset (index-aligned). */
  watched: Float64Array;
  /** Indices of the viewings kept by the filters. */
  indices: Uint32Array;
};

/** The selection for these settings and filters. */
export function select(
  prepared: PreparedDataset,
  watchTime: WatchTimeSettings,
  filters: Filters,
  today: string,
): Selection {
  const watched = computeWatched(prepared, watchTime);
  return { watched, indices: selectViewings(prepared, watched, filters, today) };
}

/** Key figures of a selection, in total and by year. */
export function selectionKeyFigures(
  prepared: PreparedDataset,
  selection: Selection,
): { total: KeyFigures; byYear: { year: number; figures: KeyFigures }[] } {
  return {
    total: keyFigures(prepared, selection.indices, selection.watched),
    byYear: keyFiguresByYear(prepared, selection.indices, selection.watched),
  };
}
