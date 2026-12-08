/**
 * "Le temps" (docs/05-CATALOGUE.md §4): activity calendar and the channel of the year, zoomable timeline, streaks
 * and pauses, race of the channels (P2); hours, days of the week, share of the day and sessions (P3). Every
 * figure follows every global filter, the period included (D-50); the axis of the calendar's figures is the
 * period within the history. The aggregates shared by several figures are computed once for the page.
 */
import { useMemo } from 'preact/hooks';
import {
  activityRanges,
  averages,
  dailySeries,
  hourProfile,
  periodRange,
  rangeLength,
  sessionStats,
  sessions,
} from '../../core/query/index.ts';
import { ActivityCalendar } from '../figures/ActivityCalendar.tsx';
import { ChannelRaceCard } from '../figures/ChannelRace.tsx';
import { DayShareCard, HourMapCard, HoursCard, SessionsCard } from '../figures/Hours.tsx';
import { StreaksCard } from '../figures/Streaks.tsx';
import { TimelineCard } from '../figures/Timeline.tsx';
import { useAppState, useData } from '../state/context.ts';
import { pageInfo } from './pages.ts';

export function TimePage() {
  const state = useAppState();
  const { prepared } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const { period } = state.filters.value;
  const today = state.today.value;
  const range = useMemo(() => periodRange(prepared, period, today), [prepared, period, today]);
  const daily = useMemo(
    () => (range === null ? null : dailySeries(prepared, selection, watched, range)),
    [prepared, selection, watched, range],
  );
  const profile = useMemo(() => hourProfile(prepared, selection, watched), [prepared, selection, watched]);
  const ranges = useMemo(() => activityRanges(prepared, selection, watched), [prepared, selection, watched]);
  const sessionList = useMemo(() => sessions(prepared, selection, watched), [prepared, selection, watched]);
  const stats = useMemo(() => sessionStats(prepared, sessionList), [prepared, sessionList]);
  const mean = useMemo(
    () =>
      daily === null
        ? null
        : averages(
            { viewings: daily.totalViewings, watchedS: daily.totalWatchedS },
            rangeLength(range),
            daily.activeDays,
          ),
    [daily, range],
  );
  const info = pageInfo('time');
  return (
    <div class="content">
      <div class="page-head">
        <h1>{info.title}</h1>
        <p>{info.description}</p>
      </div>
      <div style={{ height: '16px' }} />
      <ActivityCalendar range={range} daily={daily} />
      <TimelineCard daily={daily} />
      <StreaksCard daily={daily} />
      <ChannelRaceCard range={range} />
      <HoursCard profile={profile} range={range} />
      <HourMapCard profile={profile} range={range} />
      <DayShareCard averages={mean} ranges={ranges} coverage={profile.coverage} />
      <SessionsCard sessions={sessionList} stats={stats} coverage={profile.coverage} />
    </div>
  );
}
