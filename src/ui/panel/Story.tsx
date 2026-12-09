/**
 * The story of a channel at the head of its card (docs/05-CATALOGUE.md §6.2, D-70): its whole relationship,
 * whatever the filters — a sentence, its badges and why, and a frise of its viewings month by month from its
 * discovery to the backup, the months outside the period greyed (D-50). A click on a month opens its viewings
 * with the filters, like the rest of the card (D-44).
 */
import { useMemo } from 'preact/hooks';
import {
  channelStory,
  civilOfDayNum,
  monthOf,
  monthRange,
  type Slice,
  storyMonths,
} from '../../core/query/index.ts';
import { BADGE_INFO, badgeReason, badgesBasis } from '../badges.tsx';
import { Chart } from '../charts/Chart.tsx';
import { html } from '../charts/html.ts';
import { storyOption } from '../charts/relationship-options.ts';
import { formatMonth, formatWatched, plural } from '../format.ts';
import { useAppState, useData } from '../state/context.ts';
import { storySentence } from '../story.ts';

export function StoryBlock(props: { channel: number; channelId: string }) {
  const state = useAppState();
  const { prepared, dataset } = useData();
  const badges = state.badges.value;
  const watched = state.watched.value;
  const paths = state.wholePaths.value;
  const range = state.range.value;
  const theme = state.theme.value;
  const story = useMemo(
    () => (badges === null ? null : channelStory(badges, props.channel, paths)),
    [badges, props.channel, paths],
  );
  const months = useMemo(
    () => (badges === null ? null : storyMonths(prepared, badges, watched, props.channel)),
    [prepared, badges, watched, props.channel],
  );
  const option = useMemo(() => {
    if (months === null) return null;
    const labels = months.viewings.map((_, offset) => {
      const { year, month } = monthOf(months.first + offset);
      return `${String(month).padStart(2, '0')}/${year}`;
    });
    const inPeriod = months.viewings.map((_, offset) => {
      if (range === null) return false;
      const { year, month } = monthOf(months.first + offset);
      const days = monthRange(year, month);
      return days.to >= range.from && days.from <= range.to;
    });
    return storyOption({
      theme,
      categories: labels,
      values: months.viewings,
      inPeriod,
      tooltip: (offset) => {
        const { year, month } = monthOf(months.first + offset);
        return html`<b>${formatMonth(year, month)}</b><br/>${plural(months.viewings[offset] ?? 0, 'visionnage', 'visionnages')} · ${formatWatched(months.watchedS[offset] ?? 0)}${inPeriod[offset] ? '' : html`<br/>hors de la période`}`;
      },
    });
  }, [months, range, theme]);

  if (badges === null || story === null || months === null || option === null) return null;
  const channelSlice: Slice = { kind: 'channel', channelId: props.channelId };
  const lastYear = civilOfDayNum(badges.endDay).year;
  return (
    <div class="card flush story">
      <h3>Son histoire</h3>
      <p class="story-sentence">{storySentence(story, badges, dataset)}</p>
      {story.badges.length === 0 ? null : (
        <ul class="badge-reasons">
          {story.badges.map((id) => (
            <li key={id}>
              <span class="badge">{BADGE_INFO[id].emoji}</span> <b>{BADGE_INFO[id].name}</b> :{' '}
              {badgeReason(id, story.facts, badges)}
            </li>
          ))}
        </ul>
      )}
      <div class="sub">
        Visionnages par mois, de la découverte à {lastYear} · toute la relation : l'histoire et les badges ne
        suivent pas les filtres ; les mois hors de la période sont en gris · clic : le mois, selon les filtres
      </div>
      <Chart
        option={option}
        height={120}
        label="Visionnages de la chaîne par mois, sur toute la relation"
        stack
        slicesAt={(offset) => {
          const { year, month } = monthOf(months.first + offset);
          return [channelSlice, { kind: 'month', year, month }];
        }}
      />
      <div class="hint">{badgesBasis(badges)}</div>
    </div>
  );
}
