/**
 * Figures of "Ma relation avec les chaînes" (docs/05-CATALOGUE.md §6, P5): the badges, the wall of the crushes,
 * loyal or passing, the eras, old and new loves, the lifespans, how I discover. Badges, crushes, loyalty and
 * lifespans are facts of the whole relationship (D-66, D-71): the selection decides which channels are shown,
 * and each card says so; the eras, the loves and the discoveries follow every filter (D-50). A click details
 * what it designates.
 */
import { useMemo, useState } from 'preact/hooks';
import type { DatasetChannel } from '../../core/dataset.ts';
import {
  BADGE_IDS,
  type ChannelBadges,
  type ChannelFacts,
  type ChannelMetric,
  type ChannelRow,
  CRUSH_CURVE_DAYS,
  type CrushEntry,
  civilOfDayNum,
  type DayRange,
  type DiscoveryFigure,
  dayString,
  type Era,
  type EraQuarter,
  hasBadge,
  LIFESPAN_CLASSES,
  type Lifespans,
  LOW_COVERAGE,
  type Loves,
  PATH_KINDS,
  PATH_MIN_VIDEOS,
  type Slice,
  yearRange,
} from '../../core/query/index.ts';
import { BADGE_INFO, badgeDefinition, badgeNames, badgesBasis, channelNameOf } from '../badges.tsx';
import { Chart } from '../charts/Chart.tsx';
import { html, NO_HTML } from '../charts/html.ts';
import {
  type FidelityPoint,
  fidelityOption,
  fidelitySeries,
  lovesOption,
  stackedBarsOption,
} from '../charts/relationship-options.ts';
import { CHART_COLORS } from '../charts/themes.ts';
import { Segmented } from '../components/controls.tsx';
import {
  formatDayNum,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatSpan,
  formatThreshold,
  formatWatched,
  plural,
} from '../format.ts';
import { lifespanLabel, PATH_LABELS } from '../labels.ts';
import { Avatar, hueOf } from '../lists/media.tsx';
import { useAppState, useData } from '../state/context.ts';
import { ChannelButton } from './Channels.tsx';
import { coveragePercent } from './Hours.tsx';

const percent = (part: number, whole: number) =>
  whole === 0 ? '—' : formatPercent(Math.round((part / whole) * 100));

function useDetail(): (slices: Slice[]) => void {
  const state = useAppState();
  return (slices) => state.openPanel({ kind: 'detail', slices });
}

const channelSlice = (channel: DatasetChannel): Slice => ({ kind: 'channel', channelId: channel.id });

/** The days of a range as a slice `days` (both bounds included). */
const daysSlice = (range: DayRange): Slice => ({
  kind: 'days',
  from: dayString(range.from),
  to: dayString(range.to),
});

/** "Toute la relation" note of the cards whose figures are facts of the whole history (D-66). */
function WholeNote(props: { badges: ChannelBadges }) {
  return <div class="hint">{badgesBasis(props.badges)} Les filtres choisissent les chaînes montrées.</div>;
}

// ------------------------------------------------------------------------------------------------- badges

/** How many channels of the selection have each badge; a click details them. */
export function BadgesCard(props: { rows: readonly ChannelRow[]; badges: ChannelBadges }) {
  const state = useAppState();
  const detail = useDetail();
  const { badges, rows } = props;
  const shown = useMemo(() => {
    const counts = Object.fromEntries(BADGE_IDS.map((id) => [id, 0])) as Record<
      (typeof BADGE_IDS)[number],
      number
    >;
    for (const row of rows) for (const id of BADGE_IDS) if (hasBadge(badges, row.channel, id)) counts[id]++;
    return counts;
  }, [rows, badges]);
  const retention = state.retention.value;
  return (
    <div class="card">
      <h3>Les badges</h3>
      <div class="sub">
        Chaînes de la sélection qui ont chaque badge · réglages dans « Réglages avancés » · clic : leurs
        visionnages
      </div>
      <div class="badge-grid">
        {BADGE_IDS.map((id) => (
          <button
            type="button"
            key={id}
            class="badge-tile"
            onClick={() => detail([{ kind: 'badge', badge: id }])}
          >
            <span class="emoji" aria-hidden="true">
              {BADGE_INFO[id].emoji}
            </span>
            <span class="name">{BADGE_INFO[id].name}</span>
            <span class="v num">{formatNumber(shown[id])}</span>
            <span class="s">
              {shown[id] === badges.counts[id] ? '' : `sur ${formatNumber(badges.counts[id])} au total · `}
              {badgeDefinition(id, badges.settings, retention)}
            </span>
          </button>
        ))}
      </div>
      <WholeNote badges={badges} />
    </div>
  );
}

// ------------------------------------------------------------------------------------------- the crushes

function Sparkline(props: { curve: Int32Array; window: number }) {
  const max = Math.max(1, props.curve.at(-1) ?? 1);
  const points = Array.from(props.curve, (value, day) => `${day},${(24 - (22 * value) / max).toFixed(1)}`);
  return (
    <svg
      class="spark"
      viewBox={`0 0 ${CRUSH_CURVE_DAYS - 1} 24`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <polygon points={`0,24 ${points.join(' ')} ${CRUSH_CURVE_DAYS - 1},24`} class="area" />
      <polyline points={points.join(' ')} class="line" />
      <line x1={props.window} x2={props.window} y1={0} y2={24} class="mark" />
    </svg>
  );
}

/**
 * One ⚡ of the wall: its channel, its curve of the first days and its start; a click details these days (the
 * wall of "Ma relation", and the crushes of a year in the retrospective).
 */
export function CrushTile(props: { entry: CrushEntry; window: number }) {
  const { dataset } = useData();
  const detail = useDetail();
  const { entry, window } = props;
  const channel = dataset.channels[entry.facts.row.channel] as DatasetChannel;
  const range = { from: entry.facts.discovery, to: entry.facts.discovery + CRUSH_CURVE_DAYS - 1 };
  return (
    <button
      type="button"
      class="crush"
      title={`${channel.name ?? 'Chaîne sans nom'} : ${entry.curve[window - 1] ?? 0} vidéos en ${window} jours, ${entry.curve.at(-1) ?? 0} en ${CRUSH_CURVE_DAYS} jours ; ${formatNumber(entry.facts.row.videos)} en tout`}
      onClick={() => detail([channelSlice(channel), daysSlice(range)])}
    >
      <span class="head">
        <Avatar channel={channel} />
        <span class="name">{channel.name ?? 'Chaîne sans nom'}</span>
      </span>
      <Sparkline curve={entry.curve} window={window - 1} />
      <span class="note num">
        {formatDayNum(entry.facts.discovery)} · {plural(entry.facts.startVideos, 'vidéo', 'vidéos')} en{' '}
        {window} j
      </span>
    </button>
  );
}

/** The wall of the crushes: one tile per ⚡ discovered in the period, by day of discovery, with its curve. */
export function CrushWallCard(props: { entries: readonly CrushEntry[]; badges: ChannelBadges }) {
  const { dataset } = useData();
  const window = props.badges.settings.windowDays;
  const byYear = useMemo(() => {
    const groups: { year: number; entries: CrushEntry[] }[] = [];
    for (const entry of props.entries) {
      const year = civilOfDayNum(entry.facts.discovery).year;
      const last = groups.at(-1);
      if (last?.year === year) last.entries.push(entry);
      else groups.push({ year, entries: [entry] });
    }
    return groups;
  }, [props.entries]);
  return (
    <div class="card">
      <h3>Le mur des coups de foudre</h3>
      <div class="sub">
        Les ⚡ découverts dans la période, du plus ancien au plus récent · courbe : vidéos vues dans les{' '}
        {CRUSH_CURVE_DAYS} jours qui suivent la découverte (trait : {window} jours) · clic : ces{' '}
        {CRUSH_CURVE_DAYS} jours, selon les filtres
      </div>
      {props.entries.length === 0 ? (
        <div class="empty-page">Aucun coup de foudre découvert dans la période.</div>
      ) : (
        byYear.map((group) => (
          <section class="crush-year" key={group.year}>
            <h4>
              {group.year}{' '}
              <span class="muted">· {plural(group.entries.length, 'coup de foudre', 'coups de foudre')}</span>
            </h4>
            <div class="crush-wall">
              {group.entries.map((entry) => (
                <CrushTile
                  key={dataset.channels[entry.facts.row.channel]?.id}
                  entry={entry}
                  window={window}
                />
              ))}
            </div>
          </section>
        ))
      )}
      <WholeNote badges={props.badges} />
    </div>
  );
}

// ------------------------------------------------------------------------------------- loyal or passing

/** Loyal or passing: the channels of the selection by the years they were watched and their viewings. */
export function FidelityCard(props: {
  points: readonly ChannelFacts[];
  hidden: number;
  badges: ChannelBadges;
}) {
  const state = useAppState();
  const { dataset } = useData();
  const theme = state.theme.value;
  const { badges, points } = props;
  const { option, series } = useMemo(() => {
    let maxWatched = 1;
    let maxYears = 1;
    for (const facts of points) {
      if (facts.row.watchedS > maxWatched) maxWatched = facts.row.watchedS;
      if (facts.years > maxYears) maxYears = facts.years;
    }
    const drawn = points.map((facts): FidelityPoint => {
      const id = dataset.channels[facts.row.channel]?.id ?? '';
      const crush = hasBadge(badges, facts.row.channel, 'crush');
      const loyal = hasBadge(badges, facts.row.channel, 'loyal');
      return {
        // Spread around the integer by a hue of the id: stable from one drawing to the next.
        x: facts.years + (hueOf(id) / 360 - 0.5) * 0.6,
        y: facts.row.viewings,
        size: 4 + 22 * Math.sqrt(facts.row.watchedS / maxWatched),
        group: crush && loyal ? 'both' : crush ? 'crush' : loyal ? 'loyal' : 'other',
      };
    });
    const series = fidelitySeries(drawn);
    return {
      series,
      option: fidelityOption({
        theme,
        maxYears,
        points: drawn,
        series,
        tooltip: (index) => {
          const facts = points[index];
          if (facts === undefined) return NO_HTML;
          const names = badgeNames(badges, facts.row.channel);
          return html`<b>${channelNameOf(dataset, facts.row.channel)}</b><br/>${plural(facts.years, 'année', 'années')} · ${plural(facts.row.viewings, 'visionnage', 'visionnages')} · ${formatWatched(facts.row.watchedS)}<br/>de ${formatDayNum(facts.discovery)} à ${formatDayNum(facts.last)}${names === '' ? '' : html`<br/>${names}`}`;
        },
      }),
    };
  }, [points, badges, dataset, theme]);
  const colors = CHART_COLORS[theme];
  return (
    <div class="card">
      <h3>Fidélité ou passade</h3>
      <div class="sub">
        Une chaîne par point : années civiles où je l'ai regardée, visionnages (échelle logarithmique), taille
        selon le temps regardé · chaînes d'au moins 2 vidéos · clic : la chaîne
      </div>
      {points.length === 0 ? (
        <div class="empty-page">Aucune chaîne d'au moins 2 vidéos dans la sélection.</div>
      ) : (
        <Chart
          option={option}
          height={340}
          label="Fidélité ou passade : années et visionnages de chaque chaîne"
          slicesAt={(index, seriesIndex) => {
            const facts = points[series[seriesIndex]?.points[index] ?? -1];
            const channel = facts === undefined ? undefined : dataset.channels[facts.row.channel];
            return channel === undefined ? null : [channelSlice(channel)];
          }}
        />
      )}
      <div class="legend-row">
        <span>
          <i style={{ background: colors.series }} /> ⚡ coup de foudre
        </span>
        <span>
          <i style={{ background: colors.second }} /> 🏛️ fidèle
        </span>
        <span>
          <i style={{ background: colors.third }} /> les deux
        </span>
        <span>
          <i style={{ background: colors.text3, opacity: 0.5 }} /> les autres
        </span>
        {props.hidden > 0 ? (
          <span class="muted">
            {plural(
              props.hidden,
              'chaîne d’une seule vidéo non montrée',
              'chaînes d’une seule vidéo non montrées',
            )}
          </span>
        ) : null}
      </div>
      <WholeNote badges={badges} />
    </div>
  );
}

// ------------------------------------------------------------------------------------------------- eras

const quarterLabel = (quarter: EraQuarter) => `${quarter.year} T${quarter.quarter}`;

/** The eras: the dominant channel(s) of each quarter of the period, consecutive quarters of one channel merged. */
export function ErasCard(props: {
  quarters: readonly EraQuarter[];
  eras: readonly Era[];
  metric: ChannelMetric;
  onMetric: (metric: ChannelMetric) => void;
}) {
  const { dataset } = useData();
  const detail = useDetail();
  const { quarters, metric } = props;
  const groups = useMemo(() => {
    const result: { era: Era | null; quarters: { quarter: EraQuarter; position: number }[] }[] = [];
    let position = 0;
    for (const era of props.eras) {
      for (; position < era.first; position++)
        result.push({ era: null, quarters: [{ quarter: quarters[position] as EraQuarter, position }] });
      const members: { quarter: EraQuarter; position: number }[] = [];
      for (; position <= era.last; position++)
        members.push({ quarter: quarters[position] as EraQuarter, position });
      result.push({ era, quarters: members });
    }
    for (; position < quarters.length; position++)
      result.push({ era: null, quarters: [{ quarter: quarters[position] as EraQuarter, position }] });
    return result;
  }, [quarters, props.eras]);
  const value = (row: ChannelRow) => (metric === 'watched' ? row.watchedS : row.videos);
  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Les ères</h3>
          <div class="sub">
            La chaîne dominante de chaque trimestre de la période (
            {metric === 'watched' ? 'temps regardé' : 'vidéos distinctes'} ; à égalité, l'autre mesure, puis
            la première vue), et celles qui atteignent 80 % de la sienne · plusieurs trimestres de suite : une
            ère · selon tous les filtres · clic : la chaîne sur le trimestre
          </div>
        </div>
        <Segmented
          label="Mesure des ères"
          options={[
            { value: 'watched', label: 'Temps regardé' },
            { value: 'videos', label: 'Vidéos' },
          ]}
          value={metric}
          onChange={props.onMetric}
        />
      </div>
      {quarters.length === 0 ? (
        <div class="empty-page">Aucun trimestre dans la période.</div>
      ) : (
        <div class="eras">
          {groups.map((group) => {
            const lead = group.era === null ? null : (dataset.channels[group.era.channel] as DatasetChannel);
            return (
              <div class={group.quarters.length > 1 ? 'era long' : 'era'} key={group.quarters[0]?.position}>
                {lead !== null && group.quarters.length > 1 ? (
                  <div class="era-name" title={lead.name ?? undefined}>
                    L'ère {lead.name ?? 'sans nom'}
                  </div>
                ) : null}
                <div class="quarters">
                  {group.quarters.map(({ quarter, position }) => (
                    <div class="quarter" key={position}>
                      <div class="label num">{quarterLabel(quarter)}</div>
                      {quarter.top.length === 0 ? (
                        <div class="muted">—</div>
                      ) : (
                        quarter.top.map((row, rank) => {
                          const channel = dataset.channels[row.channel] as DatasetChannel;
                          return (
                            <button
                              type="button"
                              key={channel.id}
                              class={rank === 0 ? 'era-logo first' : 'era-logo'}
                              title={`${channel.name ?? 'Chaîne sans nom'} : ${metric === 'watched' ? formatWatched(row.watchedS) : plural(row.videos, 'vidéo', 'vidéos')}, ${percent(value(row), quarter.total)} du trimestre`}
                              onClick={() => detail([channelSlice(channel), daysSlice(quarter.range)])}
                            >
                              <Avatar channel={channel} />
                              {rank === 0 ? (
                                <span class="share num">{percent(value(row), quarter.total)}</span>
                              ) : null}
                            </button>
                          );
                        })
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ----------------------------------------------------------------------------------- old and new loves

export function LovesCard(props: { loves: Loves }) {
  const state = useAppState();
  const theme = state.theme.value;
  const [metric, setMetric] = useState<ChannelMetric>('watched');
  const { loves } = props;
  const table = metric === 'watched' ? loves.watchedS : loves.videos;
  const option = useMemo(
    () =>
      lovesOption({
        theme,
        years: loves.years,
        discoveryYears: loves.discoveryYears,
        values:
          metric === 'watched'
            ? table.map((row) => row.map((seconds) => Math.round(seconds / 360) / 10))
            : table,
        valueLabel: (value) => (metric === 'watched' ? `${formatNumber(value)} h` : formatNumber(value)),
        tooltip: (yearIndex, column) => {
          const row = table[yearIndex] ?? [];
          const total = row.reduce((sum, value) => sum + value, 0);
          const value = row[column] ?? 0;
          const text = metric === 'watched' ? formatWatched(value) : plural(value, 'vidéo', 'vidéos');
          return html`<b>${loves.years[yearIndex] ?? ''}</b> · chaînes découvertes en ${loves.discoveryYears[column] ?? ''}<br/>${text}, ${percent(value, total)} de l'année`;
        },
      }),
    [loves, metric, table, theme],
  );
  const sameYear = loves.years.map((year, row) => {
    const values = table[row] ?? [];
    const total = values.reduce((sum, value) => sum + value, 0);
    const column = loves.discoveryYears.indexOf(year);
    return { year, share: column < 0 ? null : percent(values[column] ?? 0, total) };
  });
  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Anciennes et nouvelles amours</h3>
          <div class="sub">
            {metric === 'watched' ? 'Temps regardé' : 'Vidéos distinctes'} de chaque année de la période,
            selon l'année de découverte de la chaîne (sur tout l'historique) · selon tous les filtres · clic :
            l'année et ces chaînes
          </div>
        </div>
        <Segmented
          label="Mesure des amours"
          options={[
            { value: 'watched', label: 'Temps regardé' },
            { value: 'videos', label: 'Vidéos' },
          ]}
          value={metric}
          onChange={setMetric}
        />
      </div>
      {loves.discoveryYears.length === 0 ? (
        <div class="empty-page">Aucune chaîne dans la période.</div>
      ) : (
        <>
          <Chart
            option={option}
            height={280}
            label="Temps regardé par année selon l'année de découverte des chaînes"
            slicesAt={(yearIndex, column) => {
              const year = loves.years[yearIndex];
              const found = loves.discoveryYears[column];
              if (year === undefined || found === undefined) return null;
              const days = yearRange(found);
              return [
                { kind: 'year', year },
                { kind: 'discovered', from: dayString(days.from), to: dayString(days.to) },
              ];
            }}
          />
          <div class="hint">
            Part des chaînes découvertes la même année :{' '}
            {sameYear.map((entry) => `${entry.year} ${entry.share ?? '—'}`).join(' · ')}
          </div>
        </>
      )}
    </div>
  );
}

// --------------------------------------------------------------------------------------------- lifespans

export function LifespanCard(props: { lifespans: Lifespans; badges: ChannelBadges }) {
  const state = useAppState();
  const theme = state.theme.value;
  const { lifespans } = props;
  const option = useMemo(
    () =>
      stackedBarsOption({
        theme,
        categories: LIFESPAN_CLASSES.map((_, index) => lifespanLabel(index)),
        series: [{ name: 'chaînes', values: lifespans.classes, color: CHART_COLORS[theme].series }],
        valueLabel: (value) => formatNumber(value),
        tooltip: (index) =>
          html`<b>${lifespanLabel(index)}</b><br/>${plural(lifespans.classes[index] ?? 0, 'chaîne', 'chaînes')}, ${percent(lifespans.classes[index] ?? 0, lifespans.channels)}`,
      }),
    [lifespans, theme],
  );
  const days = (value: number | null) => (value === null ? '—' : formatSpan(Math.round(value)));
  return (
    <div class="card">
      <h3>Durée de vie des relations</h3>
      <div class="sub">
        De la découverte à la dernière vue, sur tout l'historique · chaînes de la sélection · clic : les
        chaînes de cette durée
      </div>
      {lifespans.channels === 0 ? (
        <div class="empty-page">Aucune chaîne dans la sélection.</div>
      ) : (
        <>
          <div class="mini-tiles">
            <div class="tile">
              <div class="k">Un seul jour</div>
              <div class="v num">{percent(lifespans.classes[0] ?? 0, lifespans.channels)}</div>
              <div class="s">{plural(lifespans.classes[0] ?? 0, 'chaîne', 'chaînes')}</div>
            </div>
            <div class="tile">
              <div class="k">Durée médiane</div>
              <div class="v num">{days(lifespans.medianTwo)}</div>
              <div class="s">
                chaînes d'au moins 2 vidéos ({formatNumber(lifespans.two)}) ; toutes :{' '}
                {days(lifespans.median)}
              </div>
            </div>
            <div class="tile">
              <div class="k">Toujours en cours</div>
              <div class="v num">{percent(lifespans.ongoing, lifespans.channels)}</div>
              <div class="s">
                vue il y a moins de {formatThreshold(props.badges.settings.neglectedDays)} : leur durée
                continue
              </div>
            </div>
          </div>
          <Chart
            option={option}
            height={200}
            label="Répartition de la durée des relations"
            slicesAt={(index) => {
              const range = LIFESPAN_CLASSES[index];
              return range === undefined ? null : [{ kind: 'lifespan', min: range.min, max: range.max }];
            }}
          />
        </>
      )}
      <WholeNote badges={props.badges} />
    </div>
  );
}

// ------------------------------------------------------------------------------------- how I discover

const PATH_COLORS = (theme: 'light' | 'dark') => {
  const colors = CHART_COLORS[theme];
  return {
    alone: colors.text3,
    start: colors.second,
    known: colors.series,
    cascade: colors.third,
    gone: colors.muted,
    noHour: colors.empty,
    filtered: colors.outside,
  } as const;
};

export function DiscoveryCard(props: { figure: DiscoveryFigure; range: DayRange | null }) {
  const state = useAppState();
  const { dataset } = useData();
  const detail = useDetail();
  const theme = state.theme.value;
  const { figure } = props;
  const kinds = PATH_KINDS.filter((kind) => (figure.byKind[PATH_KINDS.indexOf(kind)] ?? 0) > 0);
  const option = useMemo(() => {
    const palette = PATH_COLORS(theme);
    return stackedBarsOption({
      theme,
      legend: true,
      categories: figure.byYear.map((entry) => String(entry.year)),
      series: kinds.map((kind) => ({
        name: PATH_LABELS[kind][0],
        color: palette[kind],
        values: figure.byYear.map((entry) => {
          const total = entry.byKind.reduce((sum, value) => sum + value, 0);
          return total === 0
            ? 0
            : Math.round(((entry.byKind[PATH_KINDS.indexOf(kind)] ?? 0) / total) * 1000) / 10;
        }),
      })),
      valueLabel: (value) => `${formatNumber(value)} %`,
      max: 100,
      tooltip: (index, series) => {
        const entry = figure.byYear[index];
        const kind = kinds[series];
        if (entry === undefined || kind === undefined) return NO_HTML;
        const count = entry.byKind[PATH_KINDS.indexOf(kind)] ?? 0;
        const total = entry.byKind.reduce((sum, value) => sum + value, 0);
        return html`<b>${entry.year}</b> · ${PATH_LABELS[kind][0]}<br/>${plural(count, 'chaîne', 'chaînes')}, ${percent(count, total)} des découvertes de l'année`;
      },
    });
  }, [figure, kinds, theme]);
  const coverage = figure.inSelection === 0 ? null : figure.withHour / figure.inSelection;
  // Tenths of a percent rounded down, like the figures of the hour (D-59): never 90 % below the threshold.
  const coverageText = coverage === null ? '—' : `${formatDecimal(coveragePercent(coverage))} %`;
  const low = coverage !== null && coverage < LOW_COVERAGE;
  const leaders = figure.leaders.slice(0, 10);
  return (
    <div class="card">
      <h3>Comment je découvre</h3>
      <div class="sub">
        Les chaînes découvertes dans la période, par leur premier visionnage dans les séances (P3) : seule, en
        début de séance, juste après une chaîne déjà connue, ou en cascade juste après une autre découverte ·
        part des découvertes de chaque année · selon tous les filtres · clic : ces chaînes
      </div>
      <div class={low ? 'coverage low' : 'coverage'}>
        Heure connue pour <b class="num">{coverageText}</b> des découvertes de la période (
        {formatNumber(figure.withHour)} sur {formatNumber(figure.inSelection)}, selon tous les filtres)
      </div>
      {low ? (
        <div class="banner compact" role="note">
          <span>
            <b>Couverture faible : moins de 90 % des découvertes ont leur heure.</b> Celles qui ne l'ont pas,
            connues par la seule synchronisation de l'historique, n'ont pas été datées par « Mon activité » de
            Google (lue par YT-Historian) : la figure les compte à part, sans chemin.
          </span>
        </div>
      ) : null}
      {figure.discovered === 0 ? (
        <div class="empty-page">Aucune chaîne découverte dans la période.</div>
      ) : (
        <>
          <Chart
            option={option}
            height={260}
            label="Comment je découvre les chaînes, par année"
            slicesAt={(index, series) => {
              const entry = figure.byYear[index];
              const kind = kinds[series];
              if (entry === undefined || kind === undefined || props.range === null) return null;
              const year = yearRange(entry.year);
              const from = Math.max(year.from, props.range.from);
              const to = Math.min(year.to, props.range.to);
              return [
                { kind: 'path', how: kind },
                { kind: 'discovered', from: dayString(from), to: dayString(to) },
              ];
            }}
          />
          <h4 class="sub-title">Les chaînes qui m'en ont fait découvrir le plus</h4>
          <div class="sub">
            La chaîne regardée juste avant la découverte, dans la même séance, pour les chaînes dont j'ai vu
            au moins {PATH_MIN_VIDEOS} vidéos · ce n'est que la précédente, pas forcément la cause
          </div>
          {leaders.length === 0 ? (
            <div class="muted small">Aucune.</div>
          ) : (
            <ol class="leaders">
              {leaders.map((leader) => {
                const channel = dataset.channels[leader.channel] as DatasetChannel;
                return (
                  <li key={channel.id}>
                    <ChannelButton
                      channel={channel}
                      note={plural(leader.led.length, 'découverte', 'découvertes')}
                      slices={[channelSlice(channel)]}
                    />
                    <span class="led">
                      →
                      {leader.led.map((index) => {
                        const found = dataset.channels[index] as DatasetChannel;
                        return (
                          <button
                            type="button"
                            key={found.id}
                            class="led-logo"
                            title={found.name ?? 'Chaîne sans nom'}
                            onClick={() => detail([channelSlice(found)])}
                          >
                            <Avatar channel={found} />
                          </button>
                        );
                      })}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
