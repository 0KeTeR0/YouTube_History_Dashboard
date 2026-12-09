/**
 * Figures of "Thèmes et langues" (P7, docs/05-CATALOGUE.md §9, D-82, D-83): the categories and the languages of
 * the videos watched, in total (a ranking) and year by year (the share of each label within its year, the four
 * levels of the calendar, D-53); the broad themes and the precise topics. Every figure follows every global
 * filter, the period included (D-50); the labels are today's (the API's), not the ones of the time. A click on a
 * label details it, on a cell its label in its year.
 */
import { useMemo, useState } from 'preact/hooks';
import {
  type LabelDimension,
  type LabelDistribution,
  levelOf,
  levelThresholds,
  rankedLabels,
  type Slice,
  type TopicDistribution,
} from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { hourMapOption } from '../charts/hour-options.ts';
import { html } from '../charts/html.ts';
import { rankingOption } from '../charts/options.ts';
import { CHART_COLORS } from '../charts/themes.ts';
import { Segmented } from '../components/controls.tsx';
import { formatDecimal, formatNumber, formatWatched, plural } from '../format.ts';
import { languageName } from '../labels.ts';
import { useAppState, useData } from '../state/context.ts';

type Metric = 'videos' | 'watched';

const METRICS = [
  { value: 'videos' as const, label: 'Visionnages' },
  { value: 'watched' as const, label: 'Temps regardé' },
];

const share = (part: number, whole: number) => (whole === 0 ? 0 : (part / whole) * 100);

/** "12,8 %"; a share too small to show one decimal: "< 0,1 %". */
export const percentText = (value: number) =>
  value > 0 && value < 0.05 ? '< 0,1 %' : `${formatDecimal(value)} %`;

/** Labels shown in a ranking, and as columns of the map of the years (the others are added up). */
const RANKED = 15;
const COLUMNS = 8;

const TEXT: Record<LabelDimension, { title: string; sub: string; unknown: string; other: string }> = {
  category: {
    title: 'Catégories YouTube',
    sub: 'La catégorie que le créateur a choisie pour chaque vidéo, assez grossière (« Divertissement », « Jeux vidéo »…), chaque visionnage comptant pour la sienne',
    unknown: 'de catégorie inconnue',
    other: 'autres catégories',
  },
  language: {
    title: 'Langues des vidéos',
    sub: "La langue parlée que le créateur a déclarée ou que YouTube a reconnue, sinon celle de son titre (qui n'est pas toujours celle de la vidéo) ; « sans paroles » : déclarée sans contenu linguistique",
    unknown: 'de langue inconnue',
    other: 'autres langues',
  },
};

/** The names of the labels of a dimension, once per dataset. */
function useLabelNames(dimension: LabelDimension): string[] {
  const { dataset, prepared } = useData();
  return useMemo(() => {
    if (dimension === 'category')
      return dataset.categories.map((category) => category.name ?? `Catégorie n° ${category.id}`);
    return prepared.languages.map((code) => {
      const name = languageName(code);
      return name.charAt(0).toUpperCase() + name.slice(1);
    });
  }, [dataset, prepared, dimension]);
}

/** The slice of label `k` of a dimension. */
export function labelSlice(
  dataset: { categories: readonly { id: string }[] },
  languages: readonly string[],
  dimension: LabelDimension,
  k: number,
): Slice | null {
  if (dimension === 'category') {
    const id = dataset.categories[k]?.id;
    return id === undefined ? null : { kind: 'category', category: id };
  }
  const code = languages[k];
  return code === undefined ? null : { kind: 'language', language: code };
}

const measure = (metric: Metric, viewings: ArrayLike<number>, watchedS: ArrayLike<number>, k: number) =>
  metric === 'videos' ? (viewings[k] as number) : (watchedS[k] as number);

/** The categories or the languages: a ranking of the labels, and the share of each one year by year. */
export function LabelCard(props: { distribution: LabelDistribution }) {
  const state = useAppState();
  const { dataset, prepared } = useData();
  const colors = CHART_COLORS[state.theme.value];
  const { distribution } = props;
  const { dimension, viewings, watchedS, years, byYear } = distribution;
  const text = TEXT[dimension];
  const names = useLabelNames(dimension);
  const sliceOf = (k: number) => labelSlice(dataset, prepared.languages, dimension, k);
  const [metric, setMetric] = useState<Metric>('watched');
  const what = metric === 'videos' ? 'des visionnages' : 'du temps regardé';

  const ranked = useMemo(() => rankedLabels(distribution, metric), [distribution, metric]);
  const shown = useMemo(() => ranked.slice(0, RANKED), [ranked]);
  // Year by year: the first labels as columns, the others added up in a last one.
  const columns = useMemo(() => ranked.slice(0, COLUMNS), [ranked]);
  const hasOther = ranked.length > COLUMNS;
  const total = useMemo(() => {
    let sum = 0;
    for (const k of ranked) sum += measure(metric, viewings, watchedS, k);
    return sum;
  }, [ranked, metric, viewings, watchedS]);

  const rankingOptions = useMemo(
    () =>
      rankingOption({
        names: shown.map((k) => names[k] ?? ''),
        logos: shown.map(() => null),
        values: shown.map((k) => share(measure(metric, viewings, watchedS, k), total)),
        valueLabel: percentText,
        tooltip: (position) => {
          const k = shown[position] as number;
          return html`<b>${names[k] ?? ''}</b><br/>${percentText(share(measure(metric, viewings, watchedS, k), total))} ${what}<br/>${plural(viewings[k] as number, 'visionnage', 'visionnages')} · ${formatWatched(watchedS[k] as number)}`;
        },
      }),
    [shown, names, metric, viewings, watchedS, total, what],
  );

  const count = viewings.length;
  const cells = useMemo(() => {
    const values: { share: number; viewings: number; watchedS: number }[] = [];
    years.forEach((_, row) => {
      let yearTotal = 0;
      for (let k = 0; k < count; k++)
        yearTotal += measure(metric, byYear.viewings, byYear.watchedS, row * count + k);
      const line = columns.map((k) => ({
        share: share(measure(metric, byYear.viewings, byYear.watchedS, row * count + k), yearTotal),
        viewings: byYear.viewings[row * count + k] as number,
        watchedS: byYear.watchedS[row * count + k] as number,
      }));
      if (hasOther) {
        const rest = { share: 100, viewings: 0, watchedS: 0 };
        for (let k = 0; k < count; k++) {
          if (columns.includes(k)) continue;
          rest.viewings += byYear.viewings[row * count + k] as number;
          rest.watchedS += byYear.watchedS[row * count + k] as number;
        }
        rest.share = share(metric === 'videos' ? rest.viewings : rest.watchedS, yearTotal);
        line.push(rest);
      }
      values.push(...line);
    });
    return values;
  }, [years, byYear, columns, hasOther, count, metric]);
  const columnNames = useMemo(
    () => [...columns.map((k) => names[k] ?? ''), ...(hasOther ? [text.other] : [])],
    [columns, names, hasOther, text.other],
  );
  const mapOptions = useMemo(() => {
    const thresholds = levelThresholds(cells.map((cell) => cell.share));
    const width = columnNames.length;
    return hourMapOption({
      hours: columnNames,
      days: years.map(String),
      levels: cells.map((cell) => levelOf(cell.share, thresholds)),
      colors,
      labelRotate: 30,
      tooltip: (index) => {
        const cell = cells[index];
        const year = years[Math.floor(index / width)];
        const name = columnNames[index % width] ?? '';
        if (cell === undefined || cell.viewings === 0)
          return html`<b>${year ?? ''} · ${name}</b><br/>aucun visionnage`;
        return html`<b>${year ?? ''} · ${name}</b><br/>${percentText(cell.share)} ${what} de l'année<br/>${plural(cell.viewings, 'visionnage', 'visionnages')} · ${formatWatched(cell.watchedS)}`;
      },
    });
  }, [cells, columnNames, years, colors, what]);

  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>{text.title}</h3>
          <div class="sub">
            {text.sub} · selon tous les filtres · clic sur une barre ou une case : la détailler
          </div>
        </div>
        <div class="toolbar">
          <Segmented label={`Mesure : ${text.title}`} options={METRICS} value={metric} onChange={setMetric} />
        </div>
      </div>
      <div class="coverage">
        {plural(distribution.classified, 'visionnage compté', 'visionnages comptés')}
        {distribution.unclassified === 0
          ? ''
          : ` · ${plural(distribution.unclassified, 'visionnage', 'visionnages')} ${text.unknown}, ${
              distribution.unclassified > 1 ? 'non comptés' : 'non compté'
            } (${formatDecimal(share(distribution.unclassified, distribution.classified + distribution.unclassified))} %)`}
        {ranked.length > RANKED ? ` · les ${RANKED} premières sur ${formatNumber(ranked.length)}` : ''}
      </div>
      {distribution.classified === 0 ? (
        <div class="empty-page">Aucun visionnage à répartir.</div>
      ) : (
        <>
          <Chart
            option={rankingOptions}
            height={Math.max(120, 16 + shown.length * 26)}
            label={`${text.title} : ${metric === 'videos' ? 'visionnages' : 'temps regardé'}`}
            slicesAt={(position) => {
              const k = shown[position];
              const slice = k === undefined ? null : sliceOf(k);
              return slice === null ? null : [slice];
            }}
          />
          <div class="chart-title">
            Année par année : part de chaque {dimension === 'category' ? 'catégorie' : 'langue'} dans l'année
          </div>
          <Chart
            option={mapOptions}
            height={Math.max(160, 70 + years.length * 24)}
            label={`${text.title} par année`}
            slicesAt={(index) => {
              const width = columnNames.length;
              const year = years[Math.floor(index / width)];
              const k = columns[index % width];
              const slice = k === undefined ? null : sliceOf(k);
              if (year === undefined || slice === null || (cells[index]?.viewings ?? 0) === 0) return null;
              return [{ kind: 'year', year }, slice];
            }}
          />
        </>
      )}
    </div>
  );
}

/** The broad themes and the precise topics (Wikipedia, D-82): a viewing counts for each of its topics. */
export function TopicsCard(props: { distribution: TopicDistribution }) {
  const { dataset } = useData();
  const { distribution } = props;
  const [metric, setMetric] = useState<Metric>('watched');
  const what = metric === 'videos' ? 'des visionnages' : 'du temps regardé';
  const base = metric === 'videos' ? distribution.withTopic : distribution.withTopicS;
  const { broad, precise } = useMemo(() => {
    const ranked = rankedLabels(distribution, metric);
    return {
      broad: ranked.filter((k) => dataset.topics[k]?.broad === true),
      precise: ranked.filter((k) => dataset.topics[k]?.broad !== true).slice(0, RANKED),
    };
  }, [distribution, metric, dataset]);
  const option = (list: number[]) =>
    rankingOption({
      names: list.map((k) => dataset.topics[k]?.label ?? '?'),
      logos: list.map(() => null),
      values: list.map((k) => share(measure(metric, distribution.viewings, distribution.watchedS, k), base)),
      valueLabel: percentText,
      tooltip: (position) => {
        const k = list[position] as number;
        return html`<b>${dataset.topics[k]?.label ?? ''}</b><br/>${percentText(share(measure(metric, distribution.viewings, distribution.watchedS, k), base))} ${what} des vidéos à sujets<br/>${plural(distribution.viewings[k] as number, 'visionnage', 'visionnages')} · ${formatWatched(distribution.watchedS[k] as number)}`;
      },
    });
  const broadOption = useMemo(() => option(broad), [broad, base, metric]);
  const preciseOption = useMemo(() => option(precise), [precise, base, metric]);
  const sliceAt = (list: number[]) => (position: number) => {
    const topic = dataset.topics[list[position] ?? -1];
    return topic === undefined ? null : [{ kind: 'topic', topic: topic.id } as Slice];
  };
  const all = distribution.withTopic + distribution.withoutTopic;
  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Sujets</h3>
          <div class="sub">
            Les sujets que YouTube associe à chaque vidéo (articles de Wikipédia) : les grands thèmes, puis
            les sujets précis · une vidéo compte pour chacun de ses sujets, et certaines n'ont que des sujets
            précis : les parts ne s'additionnent pas · selon tous les filtres · clic : le sujet
          </div>
        </div>
        <div class="toolbar">
          <Segmented label="Mesure : sujets" options={METRICS} value={metric} onChange={setMetric} />
        </div>
      </div>
      <div class="coverage">
        Sujets connus pour <b class="num">{formatDecimal(share(distribution.withTopic, all))} %</b> des
        visionnages ({plural(distribution.withoutTopic, 'visionnage', 'visionnages')} sans sujet, non comptés)
      </div>
      {distribution.withTopic === 0 ? (
        <div class="empty-page">Aucun visionnage d'une vidéo à sujets.</div>
      ) : (
        <div class="split even">
          <div>
            <div class="chart-title">Grands thèmes</div>
            <Chart
              option={broadOption}
              height={Math.max(80, 16 + broad.length * 26)}
              label="Grands thèmes des vidéos"
              slicesAt={sliceAt(broad)}
            />
          </div>
          <div>
            <div class="chart-title">Sujets précis (les {RANKED} premiers)</div>
            <Chart
              option={preciseOption}
              height={Math.max(80, 16 + precise.length * 26)}
              label="Sujets précis des vidéos"
              slicesAt={sliceAt(precise)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
