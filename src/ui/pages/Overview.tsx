/**
 * The overview (docs/05-CATALOGUE.md §3): key figures, averages per day, month and year, the busiest days, the
 * gone videos, the cloud of logos of the most watched channels, and the key figures by year; the banner of the
 * duplicates (D-30). Every figure follows every global filter, but the count of gone videos, which follows the
 * period only (D-50). Averages divide by the days of the period within the history (D-50).
 */
import { useMemo } from 'preact/hooks';
import {
  type Averages,
  averages,
  busiestDays,
  type DayRange,
  type DayTotals,
  dailySeries,
  dayString,
  goneVideos,
  type KeyFigures,
  periodRange,
  rangeLength,
  selectionKeyFigures,
} from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { html, NO_HTML } from '../charts/html.ts';
import { barOption } from '../charts/options.ts';
import { LogoCloud } from '../figures/LogoCloud.tsx';
import {
  formatDay,
  formatDayNum,
  formatDays,
  formatDecimal,
  formatLongDay,
  formatNumber,
  formatPercent,
  formatWatched,
  plural,
} from '../format.ts';
import { useAppState, useData } from '../state/context.ts';
import { pageInfo } from './pages.ts';

export function DuplicatesBanner() {
  const { dataset } = useData();
  const { duplicateViewings, duplicates } = dataset.report;
  if (duplicateViewings === 0) return null;
  return (
    <div class="banner" role="status">
      <span aria-hidden="true">⚠</span>
      <div>
        <b>{plural(duplicateViewings, 'visionnage compté deux fois', 'visionnages comptés deux fois')}</b>
        La sauvegarde vient d'une version de YT-Historian qui gardait des doublons de la synchro (
        {plural(duplicates, 'jour', 'jours')} de synchro couverts par un visionnage du Takeout, D-30). Ils
        sont signalés, pas retirés : mets à jour l'extension, ses prochaines sauvegardes ne les auront plus.
      </div>
    </div>
  );
}

function KeyFigureTiles(props: { total: KeyFigures; periodDays: number }) {
  const { total, periodDays } = props;
  const method = useAppState().watchTime.value.method;
  return (
    <div class="tiles">
      <div class="tile">
        <div class="k">Vidéos vues</div>
        <div class="v num">{formatNumber(total.videos)}</div>
        <div class="s">distinctes</div>
      </div>
      <div class="tile">
        <div class="k">Visionnages</div>
        <div class="v num">{formatNumber(total.viewings)}</div>
        <div class="s">une vidéo × un jour</div>
      </div>
      <div class="tile">
        <div class="k">Temps regardé</div>
        <div class="v num">{formatWatched(total.watchedS)}</div>
        <div class="s">
          {formatDays(total.watchedS)} · {method === 'bar' ? 'effectivement regardé' : 'durée des vidéos'}
        </div>
      </div>
      <div class="tile">
        <div class="k">Chaînes</div>
        <div class="v num">{formatNumber(total.channels)}</div>
        <div class="s">distinctes</div>
      </div>
      <div class="tile">
        <div class="k">Période couverte</div>
        <div class="v num small">
          {total.firstDay === null || total.lastDay === null
            ? '—'
            : `${formatDay(total.firstDay)} → ${formatDay(total.lastDay)}`}
        </div>
        <div class="s">du premier au dernier visionnage retenu</div>
      </div>
      <div class="tile">
        <div class="k">Jours actifs</div>
        <div class="v num">{formatNumber(total.activeDays)}</div>
        <div class="s">
          {periodDays === 0
            ? 'aucun jour dans la période'
            : `${formatPercent(Math.round((total.activeDays / periodDays) * 100))} des ${formatNumber(periodDays)} jours de la période`}
        </div>
      </div>
    </div>
  );
}

function AveragesCard(props: { averages: Averages | null; range: DayRange | null }) {
  const { averages: values, range } = props;
  return (
    <div class="card">
      <h3>Moyennes</h3>
      {values === null || range === null ? (
        <div class="sub">Aucun jour de la période dans l'historique.</div>
      ) : (
        <>
          <table class="figures num averages">
            <thead>
              <tr>
                <th />
                <th>par jour</th>
                <th>par jour actif</th>
                <th>par mois</th>
                <th>par an</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>Temps regardé</td>
                <td>{formatWatched(values.watchedS.perDay)}</td>
                <td>
                  {values.watchedS.perActiveDay === null ? '—' : formatWatched(values.watchedS.perActiveDay)}
                </td>
                <td>{formatWatched(values.watchedS.perMonth)}</td>
                <td>{formatWatched(values.watchedS.perYear)}</td>
              </tr>
              <tr>
                <td>Vidéos</td>
                <td>{formatDecimal(values.viewings.perDay)}</td>
                <td>
                  {values.viewings.perActiveDay === null ? '—' : formatDecimal(values.viewings.perActiveDay)}
                </td>
                <td>{formatDecimal(values.viewings.perMonth)}</td>
                <td>{formatDecimal(values.viewings.perYear)}</td>
              </tr>
            </tbody>
          </table>
          <p class="base">
            Divisé par les <b class="num">{formatNumber(values.days)} jours de la période</b> (du{' '}
            {formatDayNum(range.from)} au {formatDayNum(range.to)}, dans l'historique), soit{' '}
            <span class="num">{formatDecimal(values.months)}</span> mois ou{' '}
            <span class="num">{formatDecimal(values.years)}</span> ans de longueur moyenne (30,44 et 365,25
            jours) ; « par jour actif » : par les <b class="num">{formatNumber(values.activeDays)} jours</b>{' '}
            avec au moins un visionnage retenu. Les autres filtres ne changent pas cette base. Vidéos : les
            visionnages (une vidéo revue un autre jour compte de nouveau).
          </p>
        </>
      )}
    </div>
  );
}

function DayTile(props: { title: string; day: DayTotals | null; by: 'viewings' | 'watched' }) {
  const state = useAppState();
  const { day } = props;
  return (
    <div class="tile">
      <div class="k">{props.title}</div>
      {day === null ? (
        <div class="v num">—</div>
      ) : (
        <>
          <div class="v num">
            {props.by === 'viewings' ? plural(day.viewings, 'vidéo', 'vidéos') : formatWatched(day.watchedS)}
          </div>
          <div class="s">
            <button
              type="button"
              class="link-button"
              onClick={() =>
                state.openPanel({ kind: 'detail', slices: [{ kind: 'day', day: dayString(day.dayNum) }] })
              }
            >
              {formatLongDay(day.dayNum)}
            </button>{' '}
            ·{' '}
            {props.by === 'viewings' ? formatWatched(day.watchedS) : plural(day.viewings, 'vidéo', 'vidéos')}
          </div>
        </>
      )}
    </div>
  );
}

export function Overview() {
  const state = useAppState();
  const data = useData();
  const { prepared } = data;
  const selection = state.selection.value;
  const watched = state.watched.value;
  const { period, includeGone } = state.filters.value;
  const today = state.today.value;
  const figures = useMemo(
    () => selectionKeyFigures(prepared, { watched, indices: selection }),
    [prepared, selection, watched],
  );
  const range = useMemo(() => periodRange(prepared, period, today), [prepared, period, today]);
  const daily = useMemo(
    () => (range === null ? null : dailySeries(prepared, selection, watched, range)),
    [prepared, selection, watched, range],
  );
  const { total, byYear } = figures;
  const periodDays = rangeLength(range);
  const mean = useMemo(
    () =>
      averages({ viewings: total.viewings, watchedS: total.watchedS }, periodDays, daily?.activeDays ?? 0),
    [total, periodDays, daily],
  );
  const busiest = useMemo(() => (daily === null ? null : busiestDays(daily)), [daily]);
  const gone = useMemo(() => goneVideos(prepared, range), [prepared, range]);
  const option = useMemo(
    () =>
      barOption({
        categories: byYear.map((entry) => String(entry.year)),
        values: byYear.map((entry) => Math.round(entry.figures.watchedS / 360) / 10),
        axisLabel: (value) => `${formatNumber(value)} h`,
        tooltip: (index) => {
          const entry = byYear[index];
          if (entry === undefined) return NO_HTML;
          return html`<b>${entry.year}</b><br/>${formatWatched(entry.figures.watchedS)} · ${plural(entry.figures.viewings, 'visionnage', 'visionnages')}<br/>${plural(entry.figures.videos, 'vidéo', 'vidéos')} · ${plural(entry.figures.channels, 'chaîne', 'chaînes')}`;
        },
      }),
    [byYear],
  );
  const info = pageInfo('overview');
  const openYear = (year: number) => state.openPanel({ kind: 'detail', slices: [{ kind: 'year', year }] });

  return (
    <div class="content">
      <div class="page-head">
        <h1>{info.title}</h1>
        <p>{info.description}</p>
      </div>
      <DuplicatesBanner />
      <KeyFigureTiles total={total} periodDays={periodDays} />
      <div class="split">
        <AveragesCard averages={mean} range={range} />
        <div class="tiles stacked">
          <DayTile title="Jour le plus actif (vidéos)" day={busiest?.byViewings ?? null} by="viewings" />
          <DayTile title="Jour le plus actif (temps regardé)" day={busiest?.byWatched ?? null} by="watched" />
          <div class="tile">
            <div class="k">Vidéos disparues</div>
            <div class="v num">{formatNumber(gone.gone)}</div>
            <div class="s">
              {gone.videos === 0
                ? 'aucune vidéo vue dans la période'
                : `${formatPercent(Math.round((gone.gone / gone.videos) * 100))} des ${formatNumber(gone.videos)} vidéos vues de la période`}
              {' · '}selon la période seule{includeGone ? '' : ' (exclues des autres chiffres par le filtre)'}
            </div>
          </div>
        </div>
      </div>
      <LogoCloud range={range} />
      <div class="card">
        <h3>Par année</h3>
        <div class="sub">
          Temps regardé · selon tous les filtres · clic sur une barre ou une ligne : détailler l'année
        </div>
        {byYear.length === 0 ? (
          <div class="empty-page">Aucun visionnage avec les filtres actifs.</div>
        ) : (
          <>
            <Chart
              option={option}
              height={200}
              label="Temps regardé par année"
              slicesAt={(index) => {
                const entry = byYear[index];
                return entry === undefined ? null : [{ kind: 'year', year: entry.year }];
              }}
            />
            <table class="figures num">
              <thead>
                <tr>
                  <th>Année</th>
                  <th>Vidéos</th>
                  <th>Visionnages</th>
                  <th>Temps regardé</th>
                  <th>Chaînes</th>
                  <th>Jours actifs</th>
                </tr>
              </thead>
              <tbody>
                {byYear.map(({ year, figures: row }) => (
                  <tr key={year} class="clickable" onClick={() => openYear(year)}>
                    <td>
                      <button
                        type="button"
                        class="link-button"
                        onClick={(event) => {
                          event.stopPropagation();
                          openYear(year);
                        }}
                      >
                        {year}
                      </button>
                    </td>
                    <td>{formatNumber(row.videos)}</td>
                    <td>{formatNumber(row.viewings)}</td>
                    <td>{formatWatched(row.watchedS)}</td>
                    <td>{formatNumber(row.channels)}</td>
                    <td>{formatNumber(row.activeDays)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </div>
  );
}
