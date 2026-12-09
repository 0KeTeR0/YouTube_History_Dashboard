/**
 * Query layer (docs/01-ARCHITECTURE.md §2.3, D-21): dataset → watched time per viewing (settings) → viewings
 * kept by the global filters → slices → aggregates. Pure functions, shared by the interface and the tools.
 */
import type { Filters, WatchTimeSettings } from '../settings.ts';
import { type KeyFigures, keyFigures, keyFiguresByYear } from './key-figures.ts';
import type { PreparedDataset } from './prepare.ts';
import { computeWatched, selectViewings } from './select.ts';

export {
  type ApiCoverage,
  apiCoverage,
  apiDays,
  type Catalogue,
  catalogue,
  channelCoverage,
  channelsBySubscribers,
  EXPLORED_MIN_CATALOGUE,
  finishedVideos,
  GEM_FINISHED_BAR,
  GEM_MAX_VIEWS,
  gems,
  type LabelDimension,
  type LabelDistribution,
  labelCount,
  labelDistribution,
  mostExplored,
  rankedLabels,
  type TopicDistribution,
  topicDistribution,
  viewRanking,
} from './api.ts';
export {
  allViewings,
  BADGE_IDS,
  type BadgeId,
  badgeBit,
  badgesOf,
  type ChannelBadges,
  type ChannelFacts,
  type ChannelViewings,
  type Comeback,
  channelBadges,
  channelFacts,
  hasBadge,
  isCrush,
  monthOf,
  viewingsByChannel,
} from './badges.ts';
export {
  type CalendarDay,
  type CalendarWindow,
  calendarDays,
  calendarWindows,
  channelDays,
  type DayState,
  levelOf,
  levelThresholds,
} from './calendar.ts';
export {
  type ConcentrationPoint,
  channelRowsByYear,
  channelsWithAtLeast,
  concentration,
  type Discoveries,
  discoveries,
  type Followed,
  followedLongest,
  type Retention,
  type RetentionRow,
  retention,
  retentionClass,
  topChannelByYear,
  VIDEO_THRESHOLDS,
  type YearRows,
  type YearTop,
  yearRuns,
} from './channels.ts';
export {
  AGE_CLASSES,
  ageClass,
  BAR_CLASSES,
  barClass,
  CLASSES,
  type ClassRange,
  channelSubscriberClass,
  classSlice,
  type Dimension,
  type Distribution,
  DURATION_CLASSES,
  distribution,
  durationClass,
  HIDDEN_SUBSCRIBERS,
  inClosed,
  inOpenClosed,
  medianOf,
  SUBSCRIBER_CLASSES,
  subscriberClass,
  VIEW_CLASSES,
  viewClass,
} from './classes.ts';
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
  type SessionLinks,
  type SessionStats,
  sessionDurationS,
  sessionLinks,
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
export {
  type ChannelMetric,
  compareChannels,
  compareVideos,
  compareVideosBy,
  metricValue,
  type Top,
  topBy,
  topChannels,
  topWithTies,
  type VideoMetric,
} from './rank.ts';
export {
  type ChannelStory,
  CRUSH_CURVE_DAYS,
  type CrushEntry,
  channelStory,
  crushCurve,
  crushWall,
  type DiscoveryFigure,
  type DiscoveryPaths,
  discoveryFigure,
  discoveryPaths,
  discoveryViewings,
  ERA_CODOMINANT,
  ERA_MAX,
  type Era,
  type EraQuarter,
  eras,
  fidelity,
  LIFESPAN_CLASSES,
  type Lifespans,
  type Loves,
  lifespanOf,
  lifespans,
  loves,
  PATH_KINDS,
  PATH_MIN_VIDEOS,
  type PathKind,
  type StoryMonths,
  storyMonths,
} from './relationship.ts';
export { computeWatched, periodBounds, selectViewings } from './select.ts';
export { applySlices, type Slice, type SliceContext, SliceSchema } from './slice.ts';
export { type Run, type Streaks, streaks } from './streaks.ts';
export { defaultGranularity, type Granularity, type TimelineBucket, timelineBuckets } from './timeline.ts';
export { type Extremes, extremes, mostWatchedAgain } from './videos.ts';
export {
  bestStart,
  historyYears,
  leadingChannel,
  type Move,
  monthsOf,
  rankedChannels,
  ranksOf,
  type SameDays,
  sameDays,
  topExits,
  topMoves,
  viewingsWithin,
  type YearFacts,
  type YearSpan,
  type YearSummary,
  yearFacts,
  yearSpan,
  yearSummaries,
  yearTop,
} from './year.ts';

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
