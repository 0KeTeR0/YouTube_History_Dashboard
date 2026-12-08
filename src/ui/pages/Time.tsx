/**
 * "Le temps", calendar part (docs/05-CATALOGUE.md §4, P2): activity calendar and the channel of the year,
 * zoomable timeline, streaks and pauses, race of the channels. Every figure follows every global filter, the
 * period included (D-50); their axis is the period within the history. Hours and sessions arrive in P3.
 */
import { useMemo } from 'preact/hooks';
import { dailySeries, periodRange } from '../../core/query/index.ts';
import { ActivityCalendar } from '../figures/ActivityCalendar.tsx';
import { ChannelRaceCard } from '../figures/ChannelRace.tsx';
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
      <div class="empty-page">
        <b>Heures, jours de la semaine et séances arrivent en P3.</b>
      </div>
    </div>
  );
}
