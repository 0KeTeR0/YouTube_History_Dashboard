/**
 * Figures of the videos page (docs/05-CATALOGUE.md §7, P4): the most watched again and the first video watched,
 * the extremes (longest under the cap, shortest, oldest), the distributions of the duration of the videos, of
 * their age when watched and of the bar, in total and year by year. Every figure follows every global filter,
 * the period included (D-50); ties follow the common rule (D-63). A click on a video opens its card, a click on
 * a class details it (D-64).
 */
import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { DatasetVideo } from '../../core/dataset.ts';
import {
  CLASSES,
  classSlice,
  type Dimension,
  type Distribution,
  type Extremes,
  levelOf,
  levelThresholds,
  type Slice,
  type Top,
  type VideoRow,
} from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { categoryBarsOption, hourMapOption } from '../charts/hour-options.ts';
import { html } from '../charts/html.ts';
import { CHART_COLORS } from '../charts/themes.ts';
import { Segmented } from '../components/controls.tsx';
import {
  formatClock,
  formatDay,
  formatDecimal,
  formatLongDay,
  formatNumber,
  formatSpan,
  formatStep,
  formatTime,
  formatWatched,
  plural,
} from '../format.ts';
import { classLabel, sliceLabel } from '../labels.ts';
import { Thumb } from '../lists/media.tsx';
import { useAppState, useData } from '../state/context.ts';

type Metric = 'videos' | 'watched';

const METRICS = [
  { value: 'videos' as const, label: 'Vidéos' },
  { value: 'watched' as const, label: 'Temps regardé' },
];

function useVideo(): (index: number) => DatasetVideo {
  const { dataset } = useData();
  return (index) => dataset.videos[index] as DatasetVideo;
}

/** A video as a button: its thumbnail, its title, its channel and a note; a click opens its card. */
export function VideoButton(props: { video: DatasetVideo; note: string }) {
  const state = useAppState();
  const { dataset } = useData();
  const channel = props.video.channel === null ? null : dataset.channels[props.video.channel];
  return (
    <button
      type="button"
      class="video-button"
      onClick={() => state.openPanel({ kind: 'video', videoId: props.video.id })}
    >
      <Thumb videoId={props.video.id} />
      <span class="text">
        <span class={props.video.title === null ? 'title gone' : 'title'}>
          {props.video.title ?? 'Vidéo disparue'}
        </span>
        <span class="note">
          {channel?.name ?? '—'} · <span class="num">{props.note}</span>
        </span>
      </span>
    </button>
  );
}

export function TiedOut(props: { count: number; value: string }) {
  if (props.count === 0) return null;
  return (
    <div class="tied-out">
      + {plural(props.count, 'autre', 'autres')} à égalité ({props.value})
    </div>
  );
}

/** The videos watched on the most days, and the first video watched in the period. */
export function RewatchedCard(props: { top: Top<VideoRow>; first: number | null }) {
  const { prepared } = useData();
  const videoOf = useVideo();
  const { rows, tiedOut } = props.top;
  const first = props.first;
  const firstText = () => {
    if (first === null) return '';
    const day = formatLongDay(prepared.dayNum[first] as number);
    const hour = prepared.hour[first] as number;
    return hour < 0 ? day : `${day} à ${formatTime(hour, prepared.minute[first] as number)}`;
  };
  return (
    <div class="card">
      <h3>Les plus revues</h3>
      <div class="sub">
        Vidéos vues le plus de jours différents (un visionnage par jour) · à égalité, le temps regardé
        départage, puis la première vue · selon tous les filtres · clic : la fiche
      </div>
      <div class="split">
        <div class="runs">
          {rows.length === 0 ? (
            <div class="empty-page">Aucune vidéo vue plus d'un jour dans la période.</div>
          ) : (
            <ol class="videos">
              {rows.map((row) => (
                <li key={row.video}>
                  <VideoButton
                    video={videoOf(row.video)}
                    note={`${plural(row.viewings, 'visionnage', 'visionnages')} · ${formatWatched(row.watchedS)}`}
                  />
                </li>
              ))}
            </ol>
          )}
          <TiedOut count={tiedOut} value={plural(rows.at(-1)?.viewings ?? 0, 'visionnage', 'visionnages')} />
        </div>
        <div class="runs">
          <div class="k">Première vidéo vue de la période</div>
          {first === null ? (
            <div class="muted small">Aucune.</div>
          ) : (
            <VideoButton video={videoOf(prepared.video[first] as number)} note={firstText()} />
          )}
        </div>
      </div>
    </div>
  );
}

export function ExtremeList(props: {
  title: string;
  top: Top<VideoRow>;
  value: (row: VideoRow) => string;
  children?: ComponentChildren;
}) {
  const videoOf = useVideo();
  const { rows, tiedOut } = props.top;
  return (
    <div class="runs">
      <div class="k">{props.title}</div>
      {rows.length === 0 ? (
        <div class="muted small">Aucune.</div>
      ) : (
        <ol class="videos">
          {rows.map((row) => (
            <li key={row.video}>
              <VideoButton video={videoOf(row.video)} note={props.value(row)} />
            </li>
          ))}
        </ol>
      )}
      <TiedOut count={tiedOut} value={rows.length === 0 ? '' : props.value(rows.at(-1) as VideoRow)} />
      {props.children}
    </div>
  );
}

/** The longest video under the cap, the shortest, the oldest (D-65). */
export function ExtremesCard(props: { extremes: Extremes; capS: number }) {
  const state = useAppState();
  const { prepared, dataset } = useData();
  const { extremes, capS } = props;
  const duration = (row: VideoRow) => formatClock(prepared.videoDuration[row.video] as number);
  const published = (row: VideoRow) => {
    const day = dataset.videos[row.video]?.publishedDay;
    return day == null ? '—' : `publiée le ${formatDay(day)}`;
  };
  const overCap: Slice = { kind: 'duration', min: capS, max: null };
  return (
    <div class="card">
      <h3>Extrêmes</h3>
      <div class="sub">
        Durée et date de publication des vidéos vues dans la période · la plus longue se cherche sous le
        plafond du temps regardé ({formatStep(capS)}) : au-delà, ce sont des directs et des flux continus aux
        durées absurdes · à égalité, les visionnages puis le temps regardé départagent · clic : la fiche
      </div>
      <div class="extremes">
        <ExtremeList
          title={`Les plus longues (${formatStep(capS)} au plus)`}
          top={extremes.longest}
          value={duration}
        >
          {extremes.overCap === 0 ? null : (
            <button
              type="button"
              class="link-button over-cap"
              onClick={() => state.openPanel({ kind: 'detail', slices: [overCap] })}
            >
              {plural(extremes.overCap, 'vidéo écartée', 'vidéos écartées')} :{' '}
              {sliceLabel(overCap, dataset).toLowerCase()}
            </button>
          )}
        </ExtremeList>
        <ExtremeList title="Les plus courtes" top={extremes.shortest} value={duration} />
        <ExtremeList title="Les plus anciennes" top={extremes.oldest} value={published} />
      </div>
    </div>
  );
}

const DIMENSION_TEXT: Record<
  Dimension,
  { title: string; sub: string; unclassified: string; axis: string; label: string }
> = {
  duration: {
    title: 'Durée des vidéos regardées',
    sub: 'Durée de la vidéo de chaque visionnage (une vidéo revue compte de nouveau)',
    unclassified: 'de durée inconnue (vidéos disparues)',
    axis: 'durée',
    label: 'Durée des vidéos regardées',
  },
  age: {
    title: 'Âge des vidéos quand je les regarde',
    sub: 'Jours entre la publication et le visionnage : du frais ou du vieux ? « avant » : vue avant sa date de publication (première diffusion, vidéo republiée)',
    unclassified: 'sans date de publication (vidéos disparues)',
    axis: 'âge',
    label: 'Âge des vidéos au visionnage',
  },
  bar: {
    title: 'Complétion des visionnages',
    sub: "Barre rouge de chaque visionnage qui en a une (D-17) : « 10 % » veut dire « de 0 à 10 % », abandonnée tôt ou juste ouverte ; la dernière classe est presque toute à 100 %, vue jusqu'au bout",
    unclassified: 'sans barre',
    axis: 'barre',
    label: 'Répartition de la barre',
  },
  views: {
    title: 'Vues des vidéos regardées',
    sub: "Vues sur YouTube aujourd'hui de la vidéo de chaque visionnage (une vidéo revue compte de nouveau) : des vidéos confidentielles aux succès planétaires",
    unclassified: 'aux vues inconnues (API pas encore demandée, vidéo disparue ou inconnue de YouTube)',
    axis: 'vues',
    label: 'Vues des vidéos regardées',
  },
  subscribers: {
    title: 'Petites et grandes chaînes',
    sub: "Abonnés aujourd'hui de la chaîne de chaque visionnage ; « masqués » : la chaîne cache leur nombre. YouTube arrondit les abonnés",
    unclassified:
      "d'une chaîne aux abonnés inconnus (API pas encore demandée, vidéo disparue, chaîne inconnue de YouTube)",
    axis: 'abonnés',
    label: 'Abonnés des chaînes regardées',
  },
};

const share = (part: number, whole: number) => (whole === 0 ? 0 : Math.round((part / whole) * 1000) / 10);

/** The value of class `position` for the measure: viewings or watched seconds. */
const measureOf = (
  metric: Metric,
  viewings: ArrayLike<number>,
  watchedS: ArrayLike<number>,
  position: number,
) => (metric === 'videos' ? (viewings[position] as number) : (watchedS[position] as number));

/**
 * A distribution over classes (D-64): bars of the share of each class, and for duration and age a map of the
 * years × classes (share of each class within its year, the four levels of the calendar at the quartiles of the
 * cells, D-53). A click on a bar details its class, on a cell its class in its year.
 */
export function DistributionCard(props: {
  distribution: Distribution;
  median?: string;
  byYear: boolean;
  /** A note under the counts (the Data API's, P7). */
  note?: ComponentChildren;
  /** Distinct channels per class, said in the tooltips (subscribers). */
  channels?: Int32Array;
}) {
  const state = useAppState();
  const colors = CHART_COLORS[state.theme.value];
  const { distribution } = props;
  const { dimension } = distribution;
  const text = DIMENSION_TEXT[dimension];
  const classes = CLASSES[dimension];
  const labels = useMemo(() => classes.map((_, index) => classLabel(dimension, index)), [classes, dimension]);
  const [metric, setMetric] = useState<Metric>('videos');

  const barsOption = useMemo(() => {
    let total = 0;
    for (let k = 0; k < classes.length; k++)
      total += measureOf(metric, distribution.viewings, distribution.watchedS, k);
    const shares = classes.map((_, k) =>
      share(measureOf(metric, distribution.viewings, distribution.watchedS, k), total),
    );
    return categoryBarsOption({
      categories: labels,
      values: shares,
      name: metric === 'videos' ? '% des visionnages' : '% du temps regardé',
      valueLabel: (value) => `${formatNumber(value)} %`,
      colors,
      labelRotate: 30,
      tooltip: (k) =>
        html`<b>${labels[k] ?? ''}</b><br/>${formatDecimal(shares[k] ?? 0)} % ${
          metric === 'videos' ? 'des visionnages' : 'du temps regardé'
        }<br/>${plural(distribution.viewings[k] as number, 'visionnage', 'visionnages')} · ${formatWatched(distribution.watchedS[k] as number)}${
          props.channels === undefined
            ? ''
            : html`<br/>${plural(props.channels[k] ?? 0, 'chaîne', 'chaînes')}`
        }`,
    });
  }, [distribution, metric, labels, classes, colors, props.channels]);

  const { years, byYear } = distribution;
  const cells = useMemo(() => {
    const count = classes.length;
    const values: number[] = [];
    years.forEach((_, row) => {
      let total = 0;
      for (let k = 0; k < count; k++)
        total += measureOf(metric, byYear.viewings, byYear.watchedS, row * count + k);
      for (let k = 0; k < count; k++)
        values.push(
          total === 0 ? 0 : measureOf(metric, byYear.viewings, byYear.watchedS, row * count + k) / total,
        );
    });
    return values;
  }, [years, byYear, classes, metric]);
  const mapOption = useMemo(() => {
    const thresholds = levelThresholds(cells);
    const count = classes.length;
    return hourMapOption({
      hours: labels,
      days: years.map(String),
      levels: cells.map((value) => levelOf(value, thresholds)),
      colors,
      labelRotate: 30,
      tooltip: (index) => {
        const row = Math.floor(index / count);
        const k = index % count;
        const viewings = byYear.viewings[index] as number;
        return html`<b>${years[row] ?? ''} · ${labels[k] ?? ''}</b><br/>${
          viewings === 0
            ? 'aucun visionnage'
            : html`${formatDecimal((cells[index] ?? 0) * 100)} % ${
                metric === 'videos' ? 'des visionnages' : 'du temps regardé'
              } de l'année<br/>${plural(viewings, 'visionnage', 'visionnages')} · ${formatWatched(byYear.watchedS[index] as number)}`
        }`;
      },
    });
  }, [cells, years, byYear, labels, classes, colors, metric]);

  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>{text.title}</h3>
          <div class="sub">
            {text.sub} · selon tous les filtres · clic sur une barre{props.byYear ? ' ou une case' : ''} : la
            détailler
          </div>
        </div>
        {dimension === 'bar' ? null : (
          <div class="toolbar">
            <Segmented
              label={`Mesure : ${text.axis}`}
              options={METRICS}
              value={metric}
              onChange={setMetric}
            />
          </div>
        )}
      </div>
      <div class="coverage">
        {props.median === undefined ? null : (
          <>
            Médiane : <b class="num">{props.median}</b> ·{' '}
          </>
        )}
        {plural(distribution.classified, 'visionnage compté', 'visionnages comptés')}
        {distribution.unclassified === 0
          ? ''
          : ` · ${plural(distribution.unclassified, 'visionnage', 'visionnages')} ${text.unclassified}, ${
              distribution.unclassified > 1 ? 'non comptés' : 'non compté'
            }`}
      </div>
      {props.note}
      {distribution.classified === 0 ? (
        <div class="empty-page">Aucun visionnage à répartir.</div>
      ) : (
        <div class={props.byYear ? 'split even' : ''}>
          <Chart
            option={barsOption}
            height={240}
            label={`${text.label} : ${metric === 'videos' ? 'visionnages' : 'temps regardé'}`}
            slicesAt={(k) => {
              const slice = classSlice(dimension, k);
              return slice === null || (distribution.viewings[k] as number) === 0 ? null : [slice];
            }}
          />
          {props.byYear ? (
            <Chart
              option={mapOption}
              height={Math.max(220, 60 + years.length * 22)}
              label={`${text.label} par année : ${metric === 'videos' ? 'visionnages' : 'temps regardé'}`}
              slicesAt={(index) => {
                const count = classes.length;
                const year = years[Math.floor(index / count)];
                const slice = classSlice(dimension, index % count);
                if (year === undefined || slice === null || (byYear.viewings[index] as number) === 0)
                  return null;
                return [{ kind: 'year', year }, slice];
              }}
            />
          ) : null}
        </div>
      )}
    </div>
  );
}

/** "11 min 48 s", "1 h 02 min" or "209 jours (6 mois)": the median of a dimension. */
export function medianText(dimension: 'duration' | 'age', value: number | null): string | undefined {
  if (value === null) return undefined;
  if (dimension === 'duration') {
    const seconds = Math.round(value);
    if (seconds < 60) return `${seconds} s`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} min ${String(seconds % 60).padStart(2, '0')} s`;
    return `${Math.floor(seconds / 3600)} h ${String(Math.floor((seconds % 3600) / 60)).padStart(2, '0')} min`;
  }
  const days = Math.round(value);
  return days < 31 ? plural(days, 'jour', 'jours') : `${plural(days, 'jour', 'jours')} (${formatSpan(days)})`;
}
