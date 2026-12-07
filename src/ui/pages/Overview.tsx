/**
 * Provisional overview (docs/02-PHASES.md P1): the key figures of P0 for the current selection, in total and by
 * year, and the banner of the duplicates (D-30). The figures of §3 arrive in P2. Follows every global filter.
 */
import { useMemo } from 'preact/hooks';
import { selectionKeyFigures } from '../../core/query/index.ts';
import { Chart } from '../charts/Chart.tsx';
import { barOption } from '../charts/options.ts';
import { formatDay, formatDays, formatNumber, formatPercent, formatWatched, plural } from '../format.ts';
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

export function Overview() {
  const state = useAppState();
  const data = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const method = state.watchTime.value.method;
  const figures = useMemo(
    () => selectionKeyFigures(data.prepared, { watched, indices: selection }),
    [data, selection, watched],
  );
  const { total, byYear } = figures;
  const option = useMemo(
    () =>
      barOption({
        categories: byYear.map((entry) => String(entry.year)),
        values: byYear.map((entry) => Math.round(entry.figures.watchedS / 360) / 10),
        axisLabel: (value) => `${formatNumber(value)} h`,
        tooltip: (index) => {
          const entry = byYear[index];
          if (entry === undefined) return '';
          return `<b>${entry.year}</b><br/>${formatWatched(entry.figures.watchedS)} · ${plural(entry.figures.viewings, 'visionnage', 'visionnages')}<br/>${plural(entry.figures.videos, 'vidéo', 'vidéos')} · ${plural(entry.figures.channels, 'chaîne', 'chaînes')}`;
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
          <div class="s">{plural(total.spanDays, 'jour', 'jours')}</div>
        </div>
        <div class="tile">
          <div class="k">Jours actifs</div>
          <div class="v num">{formatNumber(total.activeDays)}</div>
          <div class="s">
            {total.spanDays === 0
              ? 'aucun'
              : `${formatPercent(Math.round((total.activeDays / total.spanDays) * 100))} de la période`}
          </div>
        </div>
      </div>
      <div class="card">
        <h3>Temps regardé par année</h3>
        <div class="sub">Selon tous les filtres · clic sur une barre ou une ligne : détailler l'année</div>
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
