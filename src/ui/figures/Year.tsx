/**
 * Figures of "Mon année YouTube" (docs/05-CATALOGUE.md §8, P6): the bar of the years, six chapters (the year in
 * figures, its channels, its record day and its months, its discoveries and crushes, the comparison with the
 * previous year, and with the Data API its themes and languages, P7) and the card of a year in the hub. The year is the period of the side bar (D-74): every figure
 * follows every filter, as on the other pages, and equals theirs for that year; only the comparison reads the
 * previous year, on the same days (D-75). A click details what it designates (D-76).
 */
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { DatasetChannel } from '../../core/dataset.ts';
import {
  bestStart,
  type ChannelMetric,
  type ChannelRow,
  type CrushEntry,
  type DayRange,
  type DayTotals,
  dayString,
  type LabelDimension,
  type LabelDistribution,
  leadingChannel,
  type Move,
  metricValue,
  monthsOf,
  rankedLabels,
  type SameDays,
  type Slice,
  topExits,
  topMoves,
  viewingsWithin,
  type YearFacts,
  type YearSpan,
  type YearSummary,
  yearTop,
} from '../../core/query/index.ts';
import { BadgeIcons } from '../badges.tsx';
import { Chart } from '../charts/Chart.tsx';
import { html, NO_HTML } from '../charts/html.ts';
import { monthsOption } from '../charts/year-options.ts';
import { NoApi, useHasApi } from '../components/ApiNote.tsx';
import { Segmented } from '../components/controls.tsx';
import {
  formatDayMonth,
  formatDayNum,
  formatDays,
  formatDecimal,
  formatLongDay,
  formatNumber,
  formatPercent,
  formatRank,
  formatWatched,
  monthName,
  plural,
} from '../format.ts';
import { languageName } from '../labels.ts';
import { Avatar } from '../lists/media.tsx';
import { useAppState, useData } from '../state/context.ts';
import { ChannelButton, TiedOut } from './Channels.tsx';
import { CrushTile } from './Relationship.tsx';
import { labelSlice } from './Topics.tsx';

const yearSlice = (year: number): Slice => ({ kind: 'year', year });
const channelSlice = (channel: DatasetChannel): Slice => ({ kind: 'channel', channelId: channel.id });
const daySlice = (dayNum: number): Slice => ({ kind: 'day', day: dayString(dayNum) });
const discoveredSlice = (range: DayRange): Slice => ({
  kind: 'discovered',
  from: dayString(range.from),
  to: dayString(range.to),
});

function useDetail(): (slices: Slice[]) => void {
  const state = useAppState();
  return (slices) => state.openPanel({ kind: 'detail', slices });
}

const channelName = (channel: DatasetChannel | undefined) => channel?.name ?? 'Chaîne sans nom';

// ------------------------------------------------------------------------------------------- the changes

/** How a value moved against the previous year: a percentage, a difference (small counts) or points (shares). */
export function changeText(current: number, previous: number, kind: 'percent' | 'count' | 'points'): string {
  let delta: number;
  if (kind === 'percent') {
    if (previous === 0) return current === 0 ? '= 0 %' : '▲';
    delta = Math.round(((current - previous) / previous) * 100);
  } else if (kind === 'points') delta = Math.round((current - previous) * 100);
  else delta = current - previous;
  const arrow = delta > 0 ? '▲' : delta < 0 ? '▼' : '=';
  const unit = kind === 'percent' ? ' %' : kind === 'points' ? (Math.abs(delta) > 1 ? ' pts' : ' pt') : '';
  return `${arrow} ${formatNumber(Math.abs(delta))}${unit}`;
}

/** The change, then the value of the previous year in small: "▼ 49 % (957 h en 2022)". */
function Change(props: {
  current: number;
  previous: number;
  kind: 'percent' | 'count' | 'points';
  then: string;
}) {
  return (
    <span class="change num">
      <b>{changeText(props.current, props.previous, props.kind)}</b> <span class="then">({props.then})</span>
    </span>
  );
}

/** "à 2022" for two whole years, else "aux mêmes jours de 2025 (du 1er janvier au 7 décembre)". */
export function sameDaysText(year: number, same: SameDays): string {
  return same.whole
    ? `à ${year - 1}`
    : `aux mêmes jours de ${year - 1} (du ${formatDayMonth(same.previous.from)} au ${formatDayMonth(same.previous.to)})`;
}

/** What a year is: "année entière", "première année, depuis le 07/02/2018", "en cours, jusqu'au 08/12/2026". */
export function spanText(span: YearSpan): string {
  const parts: string[] = [];
  if (span.first)
    parts.push(
      span.startsLate ? `première année, depuis le ${formatDayNum(span.range.from)}` : 'première année',
    );
  if (span.inProgress) parts.push(`en cours, jusqu'au ${formatDayNum(span.range.to)}`);
  return parts.length === 0 ? 'année entière' : parts.join(' · ');
}

// ---------------------------------------------------------------------------------------- the year bar

export function YearBar(props: {
  span: YearSpan;
  years: readonly number[];
  same: SameDays | null;
  onYear: (year: number | null) => void;
}) {
  const { span, years } = props;
  const { year } = span;
  const before = years.includes(year - 1) ? year - 1 : null;
  const after = years.includes(year + 1) ? year + 1 : null;
  return (
    <div class="retro-bar">
      <button
        type="button"
        class="arrow"
        disabled={before === null}
        aria-label={before === null ? 'Pas d’année précédente' : `Année ${before}`}
        onClick={() => before !== null && props.onYear(before)}
      >
        ←
      </button>
      <span class="big num">{year}</span>
      <button
        type="button"
        class="arrow"
        disabled={after === null}
        aria-label={after === null ? 'Pas d’année suivante' : `Année ${after}`}
        onClick={() => after !== null && props.onYear(after)}
      >
        →
      </button>
      <span class="what">
        <b>Mon année YouTube</b> · {spanText(span)}
        {props.same === null ? ' · sans année précédente' : ` · comparée ${sameDaysText(year, props.same)}`}
      </span>
      <fieldset class="years" aria-label="Années">
        <button type="button" onClick={() => props.onYear(null)}>
          Toutes
        </button>
        {years.map((entry) => (
          <button type="button" key={entry} aria-pressed={entry === year} onClick={() => props.onYear(entry)}>
            {entry}
          </button>
        ))}
      </fieldset>
    </div>
  );
}

function Chapter(props: {
  n: number;
  title: string;
  sub: string;
  tools?: ComponentChildren;
  children: ComponentChildren;
}) {
  return (
    <section class="chapter">
      <header>
        <span class="n">{props.n}</span>
        <h2>{props.title}</h2>
        <span class="sub">{props.sub}</span>
        {props.tools === undefined ? null : <span class="tools">{props.tools}</span>}
      </header>
      {props.children}
    </section>
  );
}

function Tile(props: { k: string; v: string; s?: ComponentChildren; slices: Slice[] }) {
  const detail = useDetail();
  return (
    <button type="button" class="tile retro-tile" onClick={() => detail(props.slices)}>
      <span class="k">{props.k}</span>
      <span class="v num">{props.v}</span>
      {props.s === undefined ? null : <span class="s">{props.s}</span>}
    </button>
  );
}

// ------------------------------------------------------------------------------------ 1. the year in figures

/**
 * The key figures of the year (those of the overview for that period), the active days and the averages per day;
 * each with its change against the same days of the previous year.
 */
export function FiguresChapter(props: {
  span: YearSpan;
  facts: YearFacts;
  /** The year and the previous one on their same days; null for the first year. */
  compared: { current: YearFacts; previous: YearFacts } | null;
  same: SameDays | null;
}) {
  const method = useAppState().watchTime.value.method;
  const { span, facts, compared } = props;
  const { year } = span;
  const { figures } = facts;
  const days = facts.range.to - facts.range.from + 1;
  const slices = [yearSlice(year)];
  const change = (
    value: (f: YearFacts) => number,
    format: (value: number) => string,
    kind: 'percent' | 'count' | 'points' = 'percent',
  ) =>
    compared === null ? null : (
      <Change
        current={value(compared.current)}
        previous={value(compared.previous)}
        kind={kind}
        then={`${format(value(compared.previous))} en ${year - 1}`}
      />
    );
  const perDay = (f: YearFacts) => f.averages?.watchedS.perDay ?? 0;
  return (
    <Chapter
      n={1}
      title="L'année en chiffres"
      sub={`Les chiffres clés de la vue d'ensemble pour ${year} · ${
        props.same === null
          ? 'première année : rien à comparer'
          : `flèche : par rapport ${sameDaysText(year, props.same)}`
      } · clic : la liste de l'année`}
    >
      <div class="tiles retro-tiles">
        <Tile
          k="Temps regardé"
          v={formatWatched(figures.watchedS)}
          s={
            <>
              {formatDays(figures.watchedS)} ·{' '}
              {method === 'bar' ? 'effectivement regardé' : 'durée des vidéos'}
              {compared === null ? null : <br />}
              {change((f) => f.figures.watchedS, formatWatched)}
            </>
          }
          slices={slices}
        />
        <Tile
          k="Vidéos vues"
          v={formatNumber(figures.videos)}
          s={change((f) => f.figures.videos, formatNumber) ?? 'distinctes'}
          slices={slices}
        />
        <Tile
          k="Visionnages"
          v={formatNumber(figures.viewings)}
          s={change((f) => f.figures.viewings, formatNumber) ?? 'une vidéo × un jour'}
          slices={slices}
        />
        <Tile
          k="Chaînes"
          v={formatNumber(figures.channels)}
          s={change((f) => f.figures.channels, formatNumber) ?? 'distinctes'}
          slices={slices}
        />
        <Tile
          k="Jours actifs"
          v={formatNumber(figures.activeDays)}
          s={
            <>
              {formatPercent(Math.round((figures.activeDays / days) * 100))} des {formatNumber(days)} jours
              {compared === null ? null : <br />}
              {change((f) => f.figures.activeDays, formatNumber)}
            </>
          }
          slices={slices}
        />
        <Tile
          k="Par jour"
          v={formatWatched(perDay(facts))}
          s={
            <>
              {formatDecimal(facts.averages?.viewings.perDay ?? 0)} vidéos par jour
              {compared === null ? null : <br />}
              {change(perDay, formatWatched)}
            </>
          }
          slices={slices}
        />
      </div>
    </Chapter>
  );
}

// ------------------------------------------------------------------------------- 2. the channels of the year

function MoveTag(props: { move: Move }) {
  const { move } = props;
  switch (move.kind) {
    case 'new':
      return <span class="tag hot">nouvelle</span>;
    case 'back':
      return <span class="tag">de retour</span>;
    default:
      return null;
  }
}

function moveText(move: Move, rank: number): string {
  if (move.kind !== 'ranked') return '';
  if (move.previous === null) return '—';
  const arrow = move.previous > rank ? '▲' : move.previous < rank ? '▼' : '=';
  return `${arrow} ${formatRank(move.previous)}`;
}

const metricText = (row: ChannelRow, metric: ChannelMetric) =>
  metric === 'watched' ? formatWatched(row.watchedS) : plural(row.videos, 'vidéo', 'vidéos');

/** The 10 first channels of the year, their move against the previous year, the entries and the exits. */
export function ChannelsChapter(props: { span: YearSpan; facts: YearFacts; previous: YearFacts | null }) {
  const { dataset, prepared } = useData();
  const detail = useDetail();
  const [metric, setMetric] = useState<ChannelMetric>('watched');
  const { span, facts, previous } = props;
  const { year } = span;
  const top = useMemo(() => yearTop(facts.rows, metric), [facts.rows, metric]);
  const moves = useMemo(
    () => topMoves(prepared, top.rows, previous?.rows ?? null, metric, span.range),
    [prepared, top, previous, metric, span],
  );
  const previousTop = useMemo(
    () => (previous === null ? null : yearTop(previous.rows, metric)),
    [previous, metric],
  );
  const exits = useMemo(
    () => (previousTop === null ? [] : topExits(facts.rows, top.rows, previousTop.rows, metric)),
    [facts.rows, top, previousTop, metric],
  );
  const first = top.rows[0];
  const max = first === undefined ? 1 : Math.max(1, metricValue(first, metric));
  const last = top.rows.at(-1);
  const count = (kind: Move['kind']) => moves.filter((move) => move.kind === kind).length;
  const stayed = moves.filter(
    (move) => move.kind === 'ranked' && move.previous !== null && move.previous <= 10,
  ).length;
  const climbed = moves.filter(
    (move) => move.kind === 'ranked' && (move.previous === null || move.previous > 10),
  ).length;
  const firstThen = previousTop?.rows[0];
  const share = (value: number | null) => (value === null ? '—' : formatPercent(Math.round(value * 100)));
  return (
    <Chapter
      n={2}
      title="Mes chaînes de l'année"
      sub={`Les 10 premières · départage : ${metric === 'watched' ? 'les vidéos' : 'le temps regardé'}, puis la première vue (D-63)${
        previous === null ? '' : ` · à droite : leur rang en ${year - 1}`
      } · clic : la chaîne en ${year}`}
      tools={
        <Segmented
          label="Classement des chaînes de l'année"
          options={[
            { value: 'watched', label: 'Temps regardé' },
            { value: 'videos', label: 'Vidéos' },
          ]}
          value={metric}
          onChange={setMetric}
        />
      }
    >
      <div class="retro-two">
        <div class="card flush">
          {top.rows.length === 0 ? (
            <div class="empty-page">Aucune chaîne cette année.</div>
          ) : (
            <ol class="retro-rank">
              {top.rows.map((row, index) => {
                const channel = dataset.channels[row.channel] as DatasetChannel;
                const move = moves[index] as Move;
                return (
                  <li key={channel.id}>
                    <button type="button" onClick={() => detail([channelSlice(channel), yearSlice(year)])}>
                      <span class="rank num">{index + 1}</span>
                      <Avatar channel={channel} />
                      <span class="name">
                        <span class="line">
                          <span class="text">{channelName(channel)}</span>
                          <BadgeIcons channel={row.channel} max={4} />
                          {previous === null ? null : <MoveTag move={move} />}
                        </span>
                        <span class="bar" style={{ width: `${(100 * metricValue(row, metric)) / max}%` }} />
                      </span>
                      <span class="value num">{metricText(row, metric)}</span>
                      <span class="move num">{moveText(move, index + 1)}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
          {last === undefined ? null : <TiedOut count={top.tiedOut} value={metricText(last, metric)} />}
          <div class="hint">
            Les 10 premières par temps regardé font {share(facts.concentration)} du temps regardé de {year}
            {previous === null ? '' : ` (${share(previous.concentration)} en ${year - 1})`} : la concentration
            de « Les chaînes ».
          </div>
        </div>
        <div class="card flush">
          {previous === null ? (
            <>
              <h3>Première année de l'historique</h3>
              <div class="sub">Toutes ces chaînes y sont découvertes : rien à comparer.</div>
            </>
          ) : (
            <>
              <h3>Entrées et sorties du top 10</h3>
              <div class="sub">Par rapport à {year - 1}</div>
              <p class="num retro-counts">
                <b>{plural(count('new'), 'nouvelle', 'nouvelles')}</b> (découvertes en {year}),{' '}
                <b>{plural(count('back'), 'de retour', 'de retour')}</b> (pas vues en {year - 1}),{' '}
                <b>{plural(climbed, 'montée', 'montées')}</b> d'au-delà du top 10,{' '}
                <b>{plural(stayed, 'restée', 'restées')}</b>.
              </p>
              {exits.length === 0 ? null : (
                <>
                  <div class="k">Sorties du top 10 de {year - 1}</div>
                  <div class="retro-list">
                    {exits.map((exit) => {
                      const channel = dataset.channels[exit.row.channel] as DatasetChannel;
                      return (
                        <ChannelButton
                          key={channel.id}
                          channel={channel}
                          note={`${formatRank(exit.previousRank)} en ${year - 1} → ${
                            exit.rank === null ? `pas vue en ${year}` : formatRank(exit.rank)
                          }`}
                          slices={exit.rank === null ? null : [channelSlice(channel), yearSlice(year)]}
                        />
                      );
                    })}
                  </div>
                </>
              )}
              <div class="k">N° 1</div>
              <div class="retro-list">
                {first === undefined ? null : (
                  <ChannelButton
                    channel={dataset.channels[first.channel] as DatasetChannel}
                    note={`en ${year} · ${metricText(first, metric)}`}
                    slices={[
                      channelSlice(dataset.channels[first.channel] as DatasetChannel),
                      yearSlice(year),
                    ]}
                  />
                )}
                {firstThen === undefined ? null : (
                  <ChannelButton
                    channel={dataset.channels[firstThen.channel] as DatasetChannel}
                    note={`en ${year - 1} · ${metricText(firstThen, metric)}`}
                    slices={[
                      channelSlice(dataset.channels[firstThen.channel] as DatasetChannel),
                      yearSlice(year),
                    ]}
                  />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </Chapter>
  );
}

// ----------------------------------------------------------------------------- 3. the record day, the months

function RecordTile(props: {
  title: string;
  day: DayTotals;
  by: ChannelMetric;
  selection: Uint32Array;
  watched: Float64Array;
}) {
  const { dataset, prepared } = useData();
  const detail = useDetail();
  const { day, by } = props;
  const leader = useMemo(
    () =>
      leadingChannel(
        prepared,
        viewingsWithin(prepared, props.selection, { from: day.dayNum, to: day.dayNum }),
        props.watched,
        by,
      ),
    [prepared, props.selection, props.watched, day, by],
  );
  const channel = leader === null ? undefined : dataset.channels[leader.channel];
  return (
    <button type="button" class="tile retro-tile record" onClick={() => detail([daySlice(day.dayNum)])}>
      <span class="k">{props.title}</span>
      <span class="v num">
        {by === 'videos' ? plural(day.viewings, 'vidéo', 'vidéos') : formatWatched(day.watchedS)}
      </span>
      <span class="s">
        {formatLongDay(day.dayNum)} ·{' '}
        {by === 'videos' ? formatWatched(day.watchedS) : plural(day.viewings, 'vidéo', 'vidéos')}
      </span>
      {channel === undefined || leader === null ? null : (
        <span class="s leader">
          surtout <Avatar channel={channel} /> {channelName(channel)} ({metricText(leader, by)})
        </span>
      )}
    </button>
  );
}

function MonthsCard(props: { year: number; facts: YearFacts; previous: YearFacts | null }) {
  const theme = useAppState().theme.value;
  const { year, facts, previous } = props;
  const months = useMemo(() => monthsOf(facts.daily), [facts.daily]);
  const before = useMemo(() => (previous === null ? null : monthsOf(previous.daily)), [previous]);
  const option = useMemo(() => {
    const hours = (bucket: (typeof months)[number]) =>
      bucket === null ? null : Math.round(bucket.watchedS / 360) / 10;
    return monthsOption({
      theme,
      values: months.map(hours),
      previous: before === null ? null : before.map(hours),
      valueLabel: (value) => `${formatNumber(value)} h`,
      tooltip: (index) => {
        const bucket = months[index];
        const then = before?.[index];
        const title = html`<b>${monthName(index + 1)} ${year}</b><br/>`;
        const line =
          bucket == null
            ? html`hors de l'historique`
            : html`${formatWatched(bucket.watchedS)} · ${plural(bucket.viewings, 'vidéo', 'vidéos')}`;
        const thenLine =
          before === null
            ? NO_HTML
            : then == null
              ? html`<br/>${year - 1} : hors des mêmes jours`
              : html`<br/>${year - 1} : ${formatWatched(then.watchedS)} · ${plural(then.viewings, 'vidéo', 'vidéos')}`;
        return html`${title}${line}${thenLine}`;
      },
    });
  }, [months, before, theme, year]);
  return (
    <div class="card flush">
      <h3>Mois par mois</h3>
      <div class="sub">
        Temps regardé{before === null ? '' : ` · en pâle : ${year - 1}, sur les mêmes jours`} · clic : le mois
      </div>
      <Chart
        option={option}
        height={180}
        label={`Temps regardé de ${year}, mois par mois`}
        slicesAt={(index, series) =>
          series === 1 && months[index] != null ? [{ kind: 'month', year, month: index + 1 }] : null
        }
      />
    </div>
  );
}

export function RecordChapter(props: {
  span: YearSpan;
  facts: YearFacts;
  previous: YearFacts | null;
  selection: Uint32Array;
  watched: Float64Array;
}) {
  const { span, facts } = props;
  const { busiest } = facts;
  return (
    <Chapter
      n={3}
      title="Jour record"
      sub={`Les jours les plus actifs de la vue d'ensemble, pour ${span.year} · clic : le jour`}
    >
      <div class="retro-two">
        {busiest === null ? (
          <div class="empty-page">Aucun visionnage cette année.</div>
        ) : (
          <div class="retro-records">
            <RecordTile
              title="Le plus de vidéos"
              day={busiest.byViewings}
              by="videos"
              selection={props.selection}
              watched={props.watched}
            />
            <RecordTile
              title="Le plus de temps regardé"
              day={busiest.byWatched}
              by="watched"
              selection={props.selection}
              watched={props.watched}
            />
          </div>
        )}
        <MonthsCard year={span.year} facts={facts} previous={props.previous} />
      </div>
    </Chapter>
  );
}

// -------------------------------------------------------------------- 4. the discoveries and the crushes

export function DiscoveriesChapter(props: {
  span: YearSpan;
  facts: YearFacts;
  compared: { current: YearFacts; previous: YearFacts } | null;
  crushes: readonly CrushEntry[];
  /** ⚡ discovered on the same days of the year and of the previous one. */
  crushCounts: { current: number; previous: number } | null;
}) {
  const { dataset, prepared } = useData();
  const badges = useAppState().badges.value;
  const { span, facts, compared } = props;
  const { year, range } = span;
  const discovered = useMemo(
    () =>
      facts.rows.filter((row) => {
        const day = prepared.channelDiscovery[row.channel] as number;
        return day >= range.from && day <= range.to;
      }),
    [facts.rows, prepared, range],
  );
  const best = useMemo(() => yearTop(discovered, 'watched', 5), [discovered]);
  const start = useMemo(
    () =>
      badges === null || props.crushes.length > 0 ? null : bestStart(prepared, badges, facts.rows, range),
    [badges, props.crushes, prepared, facts.rows, range],
  );
  const shareOf = (f: YearFacts) =>
    f.figures.watchedS === 0 ? 0 : f.discoveredWatchedS / f.figures.watchedS;
  const window = badges?.settings.windowDays ?? 30;
  const slices = [discoveredSlice(range)];
  const startChannel = start === null ? undefined : dataset.channels[start.channel];
  return (
    <Chapter
      n={4}
      title="Découvertes et coups de foudre"
      sub={`Chaînes découvertes en ${year}, sur tout l'historique (D-61) · badges sur toute la relation (D-66)`}
    >
      <div class="tiles retro-tiles">
        <Tile
          k="Chaînes découvertes"
          v={formatNumber(facts.discovered)}
          s={
            compared === null ? (
              'première année : toutes les chaînes y sont découvertes'
            ) : (
              <Change
                current={compared.current.discovered}
                previous={compared.previous.discovered}
                kind="percent"
                then={`${formatNumber(compared.previous.discovered)} en ${year - 1}`}
              />
            )
          }
          slices={slices}
        />
        <Tile
          k="Temps sur les nouvelles"
          v={formatPercent(Math.round(shareOf(facts) * 100))}
          s={
            <>
              du temps regardé de {year}
              {compared === null ? null : (
                <>
                  <br />
                  <Change
                    current={shareOf(compared.current)}
                    previous={shareOf(compared.previous)}
                    kind="points"
                    then={`${formatPercent(Math.round(shareOf(compared.previous) * 100))} en ${year - 1}`}
                  />
                </>
              )}
            </>
          }
          slices={slices}
        />
        <Tile
          k="Coups de foudre ⚡"
          v={formatNumber(props.crushes.length)}
          s={
            props.crushCounts === null ? (
              'découverts cette année'
            ) : (
              <Change
                current={props.crushCounts.current}
                previous={props.crushCounts.previous}
                kind="count"
                then={`${formatNumber(props.crushCounts.previous)} en ${year - 1}`}
              />
            )
          }
          slices={[{ kind: 'badge', badge: 'crush' }, ...slices]}
        />
      </div>
      <div class="retro-two">
        <div class="card flush">
          <h3>Les découvertes les plus regardées</h3>
          <div class="sub">Temps regardé en {year} · clic : la chaîne</div>
          {best.rows.length === 0 ? (
            <div class="empty-page">Aucune chaîne découverte cette année.</div>
          ) : (
            <div class="retro-list">
              {best.rows.map((row) => {
                const channel = dataset.channels[row.channel] as DatasetChannel;
                return (
                  <ChannelButton
                    key={channel.id}
                    channel={channel}
                    note={`découverte le ${formatDayNum(prepared.channelDiscovery[row.channel] as number)} · ${formatWatched(row.watchedS)}`}
                    slices={[channelSlice(channel), yearSlice(year)]}
                  />
                );
              })}
            </div>
          )}
        </div>
        <div class="card flush">
          <h3>Les coups de foudre de {year}</h3>
          <div class="sub">
            Le mur de « Ma relation » pour {year} · courbe : vidéos vues dans les 60 jours après la découverte
            · clic : ces jours, dans l'année
          </div>
          {props.crushes.length > 0 ? (
            <div class="crush-wall">
              {props.crushes.map((entry) => (
                <CrushTile
                  key={dataset.channels[entry.facts.row.channel]?.id}
                  entry={entry}
                  window={window}
                />
              ))}
            </div>
          ) : (
            <>
              <p class="retro-none">Aucun coup de foudre découvert en {year}.</p>
              {start === null || startChannel === undefined ? null : (
                <>
                  <div class="k">Le plus beau départ</div>
                  <div class="retro-list">
                    <ChannelButton
                      channel={startChannel}
                      note={`${plural(badges?.facts[start.channel]?.startVideos ?? 0, 'vidéo', 'vidéos')} dans ses ${window} premiers jours · découverte le ${formatDayNum(prepared.channelDiscovery[start.channel] as number)}`}
                      slices={[channelSlice(startChannel), yearSlice(year)]}
                    />
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </Chapter>
  );
}

// ---------------------------------------------------------------------- 5. against the previous year

export function ComparisonChapter(props: {
  year: number;
  same: SameDays;
  current: YearFacts;
  previous: YearFacts;
  crushCounts: { current: number; previous: number };
  onYear: (year: number) => void;
}) {
  const { dataset } = useData();
  const { year, current, previous } = props;
  const firstOf = (facts: YearFacts) => yearTop(facts.rows, 'watched', 1).rows[0];
  const nameOf = (row: ChannelRow | undefined) =>
    row === undefined ? '—' : channelName(dataset.channels[row.channel]);
  const record = (facts: YearFacts) =>
    facts.busiest === null
      ? '—'
      : `${formatNumber(facts.busiest.byViewings.viewings)} · ${formatDayNum(facts.busiest.byViewings.dayNum).slice(0, 5)}`;
  const numberRow = (
    label: string,
    value: (f: YearFacts) => number,
    format: (value: number) => string,
  ): [string, string, string, string] => [
    label,
    format(value(previous)),
    format(value(current)),
    changeText(value(current), value(previous), 'percent'),
  ];
  const first = firstOf(current);
  const firstThen = firstOf(previous);
  const rows: [string, string, string, string][] = [
    numberRow('Temps regardé', (f) => f.figures.watchedS, formatWatched),
    numberRow('Vidéos vues', (f) => f.figures.videos, formatNumber),
    numberRow('Visionnages', (f) => f.figures.viewings, formatNumber),
    numberRow('Chaînes', (f) => f.figures.channels, formatNumber),
    numberRow('Jours actifs', (f) => f.figures.activeDays, formatNumber),
    numberRow('Chaînes découvertes', (f) => f.discovered, formatNumber),
    [
      'Coups de foudre ⚡',
      formatNumber(props.crushCounts.previous),
      formatNumber(props.crushCounts.current),
      changeText(props.crushCounts.current, props.crushCounts.previous, 'count'),
    ],
    [
      'Jour record (vidéos)',
      record(previous),
      record(current),
      changeText(
        current.busiest?.byViewings.viewings ?? 0,
        previous.busiest?.byViewings.viewings ?? 0,
        'percent',
      ),
    ],
    [
      'N° 1 (temps regardé)',
      nameOf(firstThen),
      nameOf(first),
      first !== undefined && first.channel === firstThen?.channel ? 'la même' : '',
    ],
  ];
  return (
    <Chapter
      n={5}
      title={`Par rapport à ${year - 1}`}
      sub={
        props.same.whole
          ? 'Les deux années entières'
          : `Les mêmes jours des deux années : du ${formatDayMonth(props.same.current.from)} au ${formatDayMonth(props.same.current.to)}`
      }
    >
      <div class="card flush">
        <table class="figures num retro-compare">
          <thead>
            <tr>
              <th />
              <th>
                <button type="button" class="link-button" onClick={() => props.onYear(year - 1)}>
                  ← {year - 1}
                </button>
              </th>
              <th>{year}</th>
              <th>Évolution</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, then, now, change]) => (
              <tr key={label}>
                <td>{label}</td>
                <td>{then}</td>
                <td>{now}</td>
                <td>{change}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div class="hint">
          Selon les filtres de la barre latérale ; seule cette comparaison lit {year - 1}, hors de la période.
        </div>
      </div>
    </Chapter>
  );
}

// ------------------------------------------------------------------------------------------- the hub

/** The card of a year in the hub: its main figures, its months, its first channel; a click opens it. */
export function YearCard(props: { summary: YearSummary; onYear: (year: number) => void }) {
  const { dataset } = useData();
  const { span, facts, sameWatchedS, first } = props.summary;
  const months = useMemo(() => monthsOf(facts.daily), [facts.daily]);
  const max = Math.max(1, ...months.map((bucket) => bucket?.watchedS ?? 0));
  const channel = first === null ? undefined : dataset.channels[first.channel];
  const tag = span.first
    ? span.startsLate
      ? `première année · depuis le ${formatDayNum(span.range.from)}`
      : 'première année'
    : null;
  return (
    <button type="button" class="card retro-card" onClick={() => props.onYear(span.year)}>
      <span class="y num">
        {span.year}
        {tag === null ? null : <span class="tag">{tag}</span>}
        {span.inProgress ? (
          <span class="tag hot">en cours · jusqu'au {formatDayNum(span.range.to)}</span>
        ) : null}
      </span>
      <span class="kv num">
        <span>Temps regardé</span>
        <span>Vidéos vues</span>
        <b>
          {formatWatched(facts.figures.watchedS)}
          {sameWatchedS === null ? null : (
            <small> {changeText(sameWatchedS.current, sameWatchedS.previous, 'percent')}</small>
          )}
        </b>
        <b>{formatNumber(facts.figures.videos)}</b>
        <span>Chaînes</span>
        <span>Découvertes</span>
        <b>{formatNumber(facts.figures.channels)}</b>
        <b>{formatNumber(facts.discovered)}</b>
      </span>
      <span class="months" aria-hidden="true">
        {months.map((bucket, index) => (
          <i
            key={index}
            class={bucket === null ? 'out' : ''}
            style={{ height: `${bucket === null ? 4 : Math.max(2, (100 * bucket.watchedS) / max)}%` }}
          />
        ))}
      </span>
      <span class="first">
        {channel === undefined ? (
          'Aucune chaîne'
        ) : (
          <>
            <Avatar channel={channel} /> n° 1 : {channelName(channel)}
          </>
        )}
      </span>
    </button>
  );
}

// ------------------------------------------------------------------------------- 6. themes and languages

/** The categories and languages of a year, and those of the two years on their same days (D-84). */
export type YearThemes = {
  categories: LabelDistribution;
  languages: LabelDistribution;
  /** On the same days of the year and of the previous one; null for the first year. */
  compared: {
    current: { categories: LabelDistribution; languages: LabelDistribution };
    previous: { categories: LabelDistribution; languages: LabelDistribution };
  } | null;
};

/** "45 %"; a share that rounds to 0 without being 0: "< 1 %". */
const shareText = (value: number) =>
  value > 0 && value < 0.005 ? '< 1 %' : formatPercent(Math.round(100 * value));

/** Share of the watched time of label `k` among the viewings whose label is known; 0 without any. */
function labelShare(distribution: LabelDistribution, k: number): number {
  let total = 0;
  for (const value of distribution.watchedS) total += value;
  return total === 0 ? 0 : (distribution.watchedS[k] as number) / total;
}

function ThemeList(props: {
  year: number;
  dimension: LabelDimension;
  distribution: LabelDistribution;
  compared: { current: LabelDistribution; previous: LabelDistribution } | null;
  count: number;
}) {
  const { dataset, prepared } = useData();
  const detail = useDetail();
  const { year, dimension, distribution, compared } = props;
  const ranked = rankedLabels(distribution, 'watched').slice(0, props.count);
  const nameOf = (k: number) => {
    if (dimension === 'category') {
      const category = dataset.categories[k];
      return category?.name ?? `Catégorie n° ${category?.id ?? k}`;
    }
    const name = languageName(prepared.languages[k] ?? '');
    return name.charAt(0).toUpperCase() + name.slice(1);
  };
  const known = distribution.classified + distribution.unclassified;
  return (
    <div class="card flush">
      <div class="chart-title">
        {dimension === 'category' ? 'Catégories' : 'Langues'} · part du temps regardé ·{' '}
        {dimension === 'category' ? 'catégorie connue' : 'langue connue'} pour{' '}
        {known === 0 ? '—' : formatPercent(Math.round((100 * distribution.classified) / known))} des
        visionnages
      </div>
      {ranked.length === 0 ? (
        <div class="muted small">Aucune.</div>
      ) : (
        <ol class="theme-list">
          {ranked.map((k) => {
            const slice = labelSlice(dataset, prepared.languages, dimension, k);
            return (
              <li key={k}>
                <button
                  type="button"
                  class="link-button"
                  onClick={() => (slice === null ? undefined : detail([slice, yearSlice(year)]))}
                >
                  {nameOf(k)}
                </button>
                <span class="num">{shareText(labelShare(distribution, k))}</span>
                {compared === null ? null : (
                  <Change
                    current={labelShare(compared.current, k)}
                    previous={labelShare(compared.previous, k)}
                    kind="points"
                    then={`${shareText(labelShare(compared.previous, k))} en ${year - 1}`}
                  />
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}

/**
 * 6. Themes and languages of the year (D-84): the 5 first categories and the 3 first languages by watched time,
 * with their change in points on the same days of the previous year. Labels of the Data API: today's.
 */
export function ThemesChapter(props: { span: YearSpan; same: SameDays | null; themes: YearThemes }) {
  const { span, same, themes } = props;
  const { year } = span;
  const hasApi = useHasApi();
  return (
    <Chapter
      n={6}
      title="Thèmes et langues de l'année"
      sub={`Catégories et langues des vidéos d'après la YouTube Data API (aujourd'hui, pas à l'époque)${
        themes.compared === null || same === null ? '' : ` · flèches : en points, ${sameDaysText(year, same)}`
      } · clic : la catégorie ou la langue en ${year}`}
    >
      {hasApi ? (
        <div class="retro-two">
          <ThemeList
            year={year}
            dimension="category"
            distribution={themes.categories}
            compared={
              themes.compared === null
                ? null
                : {
                    current: themes.compared.current.categories,
                    previous: themes.compared.previous.categories,
                  }
            }
            count={5}
          />
          <ThemeList
            year={year}
            dimension="language"
            distribution={themes.languages}
            compared={
              themes.compared === null
                ? null
                : { current: themes.compared.current.languages, previous: themes.compared.previous.languages }
            }
            count={3}
          />
        </div>
      ) : (
        <NoApi />
      )}
    </Chapter>
  );
}
