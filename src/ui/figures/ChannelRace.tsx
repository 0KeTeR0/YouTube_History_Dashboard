/**
 * The race of the channels (docs/05-CATALOGUE.md §4; D-50): the ten first channels by cumulative watched time
 * (or videos) since the start of the period, month after month, animated; it shows the last month first and
 * replays on demand. Follows every global filter. A click on a bar details what it adds up (D-51): the channel,
 * from the start of the period to the end of the month shown.
 */
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { type ChannelMetric, channelRace, type DayRange, dayString } from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { CHART_COLORS } from '../charts/themes.ts';
import { raceOption } from '../charts/time-options.ts';
import { Segmented } from '../components/controls.tsx';
import { formatMonth, formatNumber } from '../format.ts';
import { useAppState, useData } from '../state/context.ts';

const COUNT = 10;
/** Duration of one month of the race. */
export const STEP_MS = 450;

let races = 0;

export function ChannelRaceCard(props: { range: DayRange | null }) {
  const state = useAppState();
  const { prepared, dataset } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const colors = CHART_COLORS[state.theme.value];
  const { range } = props;
  const [metric, setMetric] = useState<ChannelMetric>('watched');
  const computed = useMemo(() => {
    races++;
    return {
      id: races,
      race: range === null ? null : channelRace(prepared, selection, watched, range, metric, COUNT),
    };
  }, [prepared, selection, watched, range, metric]);
  const { race } = computed;
  const last = race === null ? 0 : race.months.length - 1;
  // The month shown and the playing belong to one race: a new race (filters, metric) shows its last month,
  // stopped, without a render more.
  const [position, setPosition] = useState<{ race: number; frame: number } | null>(null);
  const [playingRace, setPlayingRace] = useState<number | null>(null);
  const playing = playingRace === computed.id;
  const shown = position !== null && position.race === computed.id ? Math.min(position.frame, last) : last;
  const shownNow = useRef(shown);
  shownNow.current = shown;

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (shownNow.current >= last) setPlayingRace(null);
      else setPosition({ race: computed.id, frame: shownNow.current + 1 });
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [playing, last, computed.id]);
  const month = race?.months[shown];
  const option = useMemo(
    () =>
      race === null || month === undefined
        ? null
        : raceOption({
            race,
            frame: shown,
            count: COUNT,
            metric,
            names: race.channels.map((channel) => dataset.channels[channel]?.name ?? 'Chaîne sans nom'),
            logos: race.channels.map((channel) => dataset.channels[channel]?.avatarUrl ?? null),
            durationMs: playing ? STEP_MS : 300,
            colors,
            valueLabel: (value) =>
              metric === 'watched' ? `${formatNumber(Math.round(value))} h` : formatNumber(Math.round(value)),
          }),
    [race, shown, metric, dataset, playing, colors, month],
  );

  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Course des chaînes</h3>
          <div class="sub">
            Les {COUNT} premières par {metric === 'watched' ? 'temps regardé' : 'vidéos vues'} cumulé depuis
            le début de la période, mois après mois · selon tous les filtres · clic sur une barre : ce qu'elle
            cumule
          </div>
        </div>
        <div class="toolbar">
          <Segmented
            label="Classer selon"
            options={[
              { value: 'watched', label: 'Temps regardé' },
              { value: 'videos', label: 'Vidéos' },
            ]}
            value={metric}
            onChange={setMetric}
          />
        </div>
      </div>
      {race === null || option === null || race.channels.length === 0 ? (
        <div class="empty-page">Aucune chaîne avec les filtres actifs.</div>
      ) : (
        <>
          <div class="race-controls">
            <button
              type="button"
              class="play"
              onClick={() => {
                if (playing) setPlayingRace(null);
                else {
                  if (shown >= last) setPosition({ race: computed.id, frame: 0 });
                  setPlayingRace(computed.id);
                }
              }}
            >
              {playing ? '⏸ Pause' : shown >= last ? '▶ Rejouer' : '▶ Lecture'}
            </button>
            <input
              type="range"
              aria-label="Mois de la course"
              min={0}
              max={last}
              step={1}
              value={shown}
              onInput={(event) => {
                setPlayingRace(null);
                setPosition({ race: computed.id, frame: Number(event.currentTarget.value) });
              }}
            />
            <span class="num month">{month === undefined ? '' : formatMonth(month.year, month.month)}</span>
          </div>
          <Chart
            option={option}
            height={COUNT * 30 + 12}
            label="Course des chaînes"
            slicesAt={(index) => {
              const channel = race.channels[index];
              const end = race.monthEnds[shown];
              if (channel === undefined || end === undefined || range === null) return null;
              return [
                { kind: 'channel', channelId: dataset.channels[channel]?.id ?? '' },
                { kind: 'days', from: dayString(range.from), to: dayString(end) },
              ];
            }}
          />
        </>
      )}
    </div>
  );
}
