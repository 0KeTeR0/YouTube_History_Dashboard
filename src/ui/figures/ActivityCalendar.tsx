/**
 * The activity calendar (docs/05-CATALOGUE.md §4; D-50): a whole year at a time (or the last 12 months in one
 * block), the days outside the period greyed; its colour levels are the quartiles of the active days of the
 * whole period, so that two years compare. Above it, the most watched channel of what it shows, animated, and
 * the next four; its days are marked on the calendar one after the other (the hovered channel's instead).
 * Follows every global filter. A click on a day, a channel: detail it.
 */
import { useMemo, useRef, useState } from 'preact/hooks';
import type { DatasetChannel } from '../../core/dataset.ts';
import {
  applySlices,
  type CalendarDay,
  type CalendarWindow,
  type ChannelMetric,
  type ChannelRow,
  calendarDays,
  calendarWindows,
  channelDays,
  type DailySeries,
  type DayRange,
  dayString,
  keyFigures,
  levelThresholds,
  metricValue,
  type Slice,
  topChannels,
} from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { type Html, html, NO_HTML } from '../charts/html.ts';
import { CHART_COLORS } from '../charts/themes.ts';
import { calendarOption } from '../charts/time-options.ts';
import { Segmented } from '../components/controls.tsx';
import { formatLongDay, formatNumber, formatPercent, formatWatched, plural } from '../format.ts';
import { Avatar } from '../lists/media.tsx';
import { useAppState, useData } from '../state/context.ts';
import { CountUp } from './CountUp.tsx';
import { useWidth } from './use-width.ts';

/** Width of a cell of the calendar: one of its ~54 weeks, in the card's width. */
export const calendarCell = (cardWidth: number) => Math.max(4, (cardWidth - 32 - 34) / 54);

/** Height of the calendar for square cells (between 10 and 22 px high). */
export const calendarHeight = (cardWidth: number) =>
  Math.round(Math.min(22, Math.max(10, calendarCell(cardWidth))) * 7 + 26);

const keyOf = (window: CalendarWindow) => (window.kind === 'last12' ? 'last12' : String(window.year));
const titleOf = (window: CalendarWindow) =>
  window.kind === 'last12' ? '12 derniers mois' : String(window.year);

function dayTooltip(day: CalendarDay | undefined): Html {
  if (day === undefined) return NO_HTML;
  const title = html`<b>${formatLongDay(day.dayNum)}</b><br/>`;
  switch (day.state) {
    case 'before':
      return html`${title}avant le premier visionnage de l'historique`;
    case 'after':
      return html`${title}après la sauvegarde`;
    case 'out':
      return html`${title}hors période`;
    case 'in':
      return day.viewings === 0
        ? html`${title}aucun visionnage`
        : html`${title}${plural(day.viewings, 'vidéo', 'vidéos')} · ${formatWatched(day.watchedS)}`;
  }
}

function Legend(props: { colors: (typeof CHART_COLORS)['light']; marked: string | null }) {
  const { colors } = props;
  return (
    <div class="legend">
      <span>Moins</span>
      {[colors.empty, ...colors.levels].map((color) => (
        <i key={color} style={{ background: color }} />
      ))}
      <span>Plus</span>
      <span class="sep">
        <i style={{ background: colors.outside, outline: `1px solid ${colors.border}` }} /> hors période
      </span>
      {props.marked === null ? null : (
        <span class="sep">
          <b class="dot" style={{ background: colors.ink }} /> jours de {props.marked}
        </span>
      )}
    </div>
  );
}

export function ActivityCalendar(props: { range: DayRange | null; daily: DailySeries | null }) {
  const state = useAppState();
  const { prepared, dataset } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const { period } = state.filters.value;
  const today = state.today.value;
  const colors = CHART_COLORS[state.theme.value];
  const { range, daily } = props;
  const [metric, setMetric] = useState<ChannelMetric>('watched');
  const [chosen, setChosen] = useState<string | null>(null);
  const [hover, setHover] = useState<number | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const width = useWidth(host);

  const windows = useMemo(() => calendarWindows(period, range, today), [period, range, today]);
  const window = useMemo(
    () => windows.find((entry) => keyOf(entry) === chosen) ?? windows[0] ?? null,
    [windows, chosen],
  );
  const windowKey = window === null ? '' : keyOf(window);
  const windowSlice = useMemo<Slice | null>(() => {
    if (window === null) return null;
    return window.kind === 'year'
      ? { kind: 'year', year: window.year }
      : { kind: 'days', from: dayString(window.range.from), to: dayString(window.range.to) };
  }, [window]);
  const indices = useMemo(
    () => (windowSlice === null ? new Uint32Array(0) : applySlices(prepared, selection, [windowSlice])),
    [prepared, selection, windowSlice],
  );
  const totals = useMemo(() => keyFigures(prepared, indices, watched), [prepared, indices, watched]);
  const thresholds = useMemo(
    () => (daily === null ? [] : levelThresholds(metric === 'watched' ? daily.watchedS : daily.viewings)),
    [daily, metric],
  );
  const days = useMemo(
    () => (window === null ? [] : calendarDays(window.range, daily, prepared.history)),
    [window, daily, prepared],
  );
  const top = useMemo(
    () => topChannels(prepared, indices, watched, metric, 5),
    [prepared, indices, watched, metric],
  );
  const highlighted: ChannelRow | null = top[hover ?? 0] ?? null;
  const markedChannel = highlighted?.channel ?? null;
  const marked = useMemo(
    () => (markedChannel === null ? [] : channelDays(prepared, indices, markedChannel)),
    [prepared, indices, markedChannel],
  );
  const option = useMemo(
    () =>
      window === null
        ? null
        : calendarOption({
            window: window.range,
            days,
            metric,
            thresholds,
            marked,
            dotSize: Math.min(6, Math.max(3, calendarCell(width) * 0.5)),
            colors,
            tooltip: (index) => dayTooltip(days[index]),
          }),
    [window, days, metric, thresholds, marked, colors, width],
  );

  if (window === null || option === null) {
    return (
      <div class="card" ref={host}>
        <h3>Calendrier d'activité</h3>
        <div class="empty-page">Aucun jour de la période dans l'historique.</div>
      </div>
    );
  }
  const channelOf = (row: ChannelRow) => dataset.channels[row.channel] as DatasetChannel;
  const open = (row: ChannelRow) =>
    state.openPanel({
      kind: 'detail',
      slices: [
        { kind: 'channel', channelId: channelOf(row).id },
        ...(windowSlice === null ? [] : [windowSlice]),
      ],
    });
  const total = metric === 'watched' ? totals.watchedS : totals.videos;
  const lead = top[0] ?? null;
  const valueText = (value: number) =>
    metric === 'watched' ? formatWatched(value) : plural(Math.round(value), 'vidéo', 'vidéos');

  return (
    <div class="card" ref={host}>
      <div class="card-top">
        <div>
          <h3>Calendrier d'activité</h3>
          <div class="sub">
            Couleur : {metric === 'watched' ? 'temps regardé' : 'vidéos'} du jour · selon tous les filtres,
            jours hors période grisés · clic sur un jour : le détailler
          </div>
        </div>
        <div class="toolbar">
          <Segmented
            label="Couleur selon"
            options={[
              { value: 'watched', label: 'Temps regardé' },
              { value: 'videos', label: 'Vidéos' },
            ]}
            value={metric}
            onChange={setMetric}
          />
        </div>
      </div>
      <Segmented
        label="Année affichée"
        options={windows.map((entry) => ({ value: keyOf(entry), label: titleOf(entry) }))}
        value={windowKey}
        onChange={(value) => {
          setChosen(value);
          setHover(null);
        }}
      />
      {lead === null ? (
        <div class="year-top empty">
          Aucun visionnage d'une chaîne {window.kind === 'year' ? `en ${window.year}` : 'sur ces 12 mois'}.
        </div>
      ) : (
        <div class="year-top">
          <button
            type="button"
            class="lead"
            key={`${windowKey}-${metric}-${lead.channel}`}
            onClick={() => open(lead)}
            onMouseEnter={() => setHover(0)}
            onFocus={() => setHover(0)}
          >
            <Avatar channel={channelOf(lead)} large />
            <span>
              <span class="k">
                Chaîne la plus regardée{' '}
                {window.kind === 'year' ? `de ${window.year}` : 'des 12 derniers mois'}
              </span>
              <span class="name">{channelOf(lead).name ?? 'Chaîne sans nom'}</span>
              <span class="s">
                <CountUp value={metricValue(lead, metric)} format={valueText} /> ·{' '}
                {total > 0 ? formatPercent(Math.round((metricValue(lead, metric) / total) * 100)) : '—'}{' '}
                {metric === 'watched' ? 'du temps regardé' : 'des vidéos vues'} · ses jours sont pointés
              </span>
            </span>
          </button>
          <ol class="next" onMouseLeave={() => setHover(null)}>
            {top.slice(1).map((row, index) => (
              <li key={row.channel}>
                <button
                  type="button"
                  aria-pressed={hover === index + 1}
                  onClick={() => open(row)}
                  onMouseEnter={() => setHover(index + 1)}
                  onFocus={() => setHover(index + 1)}
                >
                  <span class="rank">{index + 2}</span>
                  <Avatar channel={channelOf(row)} />
                  <span class="name">{channelOf(row).name ?? 'Chaîne sans nom'}</span>
                  <span class="value num">{valueText(metricValue(row, metric))}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
      <Chart
        option={option}
        height={calendarHeight(width)}
        label={`Calendrier d'activité : ${titleOf(window)}`}
        slicesAt={(index, series) => {
          const day = series === 0 ? days[index] : undefined;
          return day === undefined || day.state !== 'in' || day.viewings === 0
            ? null
            : [{ kind: 'day', day: dayString(day.dayNum) }];
        }}
      />
      <Legend
        colors={colors}
        marked={highlighted === null ? null : (channelOf(highlighted).name ?? 'Chaîne sans nom')}
      />
      <div class="hint num">
        {titleOf(window)} : {plural(totals.viewings, 'visionnage', 'visionnages')} ·{' '}
        {formatWatched(totals.watchedS)} · {plural(totals.activeDays, 'jour actif', 'jours actifs')} ·{' '}
        {formatNumber(days.filter((day) => day.state === 'in').length)} jours de la période dans la vue
      </div>
    </div>
  );
}
