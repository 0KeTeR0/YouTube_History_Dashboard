/**
 * The zoomable timeline (docs/05-CATALOGUE.md §4): watched time and videos (viewings) by day, ISO week or month
 * over the period, in two bands that share the time axis and the zoom (a slider): no second value axis.
 * Follows every global filter. A click on a bar details its day, week or month.
 */
import { useMemo, useState } from 'preact/hooks';
import {
  type DailySeries,
  dayString,
  defaultGranularity,
  type Granularity,
  type Slice,
  type TimelineBucket,
  timelineBuckets,
} from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { html, NO_HTML } from '../charts/html.ts';
import { CHART_COLORS } from '../charts/themes.ts';
import { timelineOption } from '../charts/time-options.ts';
import { Segmented } from '../components/controls.tsx';
import { formatDayNum, formatLongDay, formatMonth, formatNumber, formatWatched, plural } from '../format.ts';
import { useAppState } from '../state/context.ts';

export function bucketTitle(bucket: TimelineBucket, granularity: Granularity): string {
  switch (granularity) {
    case 'day':
      return formatLongDay(bucket.start);
    case 'week':
      return `Semaine ${bucket.number} de ${bucket.year} · du ${formatDayNum(bucket.start)} au ${formatDayNum(bucket.end)}`;
    case 'month':
      return formatMonth(bucket.year, bucket.number);
  }
}

export function bucketSlice(bucket: TimelineBucket, granularity: Granularity): Slice {
  switch (granularity) {
    case 'day':
      return { kind: 'day', day: dayString(bucket.start) };
    case 'week':
      return { kind: 'week', monday: dayString(bucket.start) };
    case 'month':
      return { kind: 'month', year: bucket.year, month: bucket.number };
  }
}

export function TimelineCard(props: { daily: DailySeries | null }) {
  const state = useAppState();
  const colors = CHART_COLORS[state.theme.value];
  const { daily } = props;
  const [chosen, setChosen] = useState<Granularity | null>(null);
  const granularity =
    chosen ?? defaultGranularity(daily === null ? 0 : daily.range.to - daily.range.from + 1);
  const buckets = useMemo(
    () => (daily === null ? [] : timelineBuckets(daily, granularity)),
    [daily, granularity],
  );
  const option = useMemo(
    () =>
      timelineOption({
        buckets,
        granularity,
        colors,
        hoursLabel: (hours) => `${formatNumber(hours)} h`,
        countLabel: formatNumber,
        tooltip: (index) => {
          const bucket = buckets[index];
          if (bucket === undefined) return NO_HTML;
          return html`<b>${bucketTitle(bucket, granularity)}</b><br/>${formatWatched(bucket.watchedS)} · ${plural(bucket.viewings, 'vidéo', 'vidéos')}`;
        },
      }),
    [buckets, granularity, colors],
  );
  return (
    <div class="card">
      <div class="card-top">
        <div>
          <h3>Timeline</h3>
          <div class="sub">
            Temps regardé et vidéos (visionnages) · zoom : la glissière du bas (ses poignées, ou y tracer une
            plage) · selon tous les filtres · clic sur une barre : la détailler
          </div>
        </div>
        <div class="toolbar">
          <Segmented
            label="Pas de la timeline"
            options={[
              { value: 'day', label: 'Jour' },
              { value: 'week', label: 'Semaine' },
              { value: 'month', label: 'Mois' },
            ]}
            value={granularity}
            onChange={setChosen}
          />
        </div>
      </div>
      {daily === null ? (
        <div class="empty-page">Aucun jour de la période dans l'historique.</div>
      ) : (
        <Chart
          option={option}
          height={320}
          label={`Timeline par ${granularity === 'day' ? 'jour' : granularity === 'week' ? 'semaine' : 'mois'}`}
          slicesAt={(index) => {
            const bucket = buckets[index];
            return bucket === undefined || bucket.viewings === 0 ? null : [bucketSlice(bucket, granularity)];
          }}
        />
      )}
    </div>
  );
}
