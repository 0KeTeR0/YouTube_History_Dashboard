/**
 * "Les vidéos" (docs/05-CATALOGUE.md §7, P4): the figures of the videos over the full list of P1 (D-41); with the
 * Data API (P7), the most and the least viewed, the views of the videos watched and the gems. The rows of the
 * videos of the selection are computed once for the page and shared by the figures and the list. Every figure
 * follows every global filter, the period included (D-50).
 */
import { useMemo } from 'preact/hooks';
import {
  apiCoverage,
  distribution,
  extremes,
  finishedVideos,
  gems,
  medianOf,
  mostWatchedAgain,
  videoRows,
  viewRanking,
} from '../../core/query/index.ts';
import { ApiNote, NoApi, useHasApi } from '../components/ApiNote.tsx';
import { GemsCard, ViewsCard } from '../figures/Api.tsx';
import { DistributionCard, ExtremesCard, medianText, RewatchedCard } from '../figures/Videos.tsx';
import { VideoList } from '../lists/Lists.tsx';
import { useAppState, useData } from '../state/context.ts';
import { pageInfo } from './pages.ts';

export function VideosPage() {
  const state = useAppState();
  const { prepared } = useData();
  const selection = state.selection.value;
  const watched = state.watched.value;
  const { capS } = state.watchTime.value;
  const rows = useMemo(() => videoRows(prepared, selection, watched), [prepared, selection, watched]);
  const again = useMemo(() => mostWatchedAgain(rows, 10), [rows]);
  const extreme = useMemo(() => extremes(prepared, rows, capS, 5), [prepared, rows, capS]);
  const durations = useMemo(
    () => distribution(prepared, selection, watched, 'duration'),
    [prepared, selection, watched],
  );
  const ages = useMemo(
    () => distribution(prepared, selection, watched, 'age'),
    [prepared, selection, watched],
  );
  const bars = useMemo(
    () => distribution(prepared, selection, watched, 'bar'),
    [prepared, selection, watched],
  );
  const coverage = useMemo(() => apiCoverage(prepared, selection), [prepared, selection]);
  const most = useMemo(() => viewRanking(prepared, rows, 'desc', 10), [prepared, rows]);
  const least = useMemo(() => viewRanking(prepared, rows, 'asc', 10), [prepared, rows]);
  const views = useMemo(
    () => distribution(prepared, selection, watched, 'views'),
    [prepared, selection, watched],
  );
  const finished = useMemo(() => finishedVideos(prepared, selection), [prepared, selection]);
  const gemList = useMemo(() => gems(prepared, selection, rows, 20), [prepared, selection, rows]);
  const hasApi = useHasApi();
  const medians = useMemo(
    () => ({
      duration: medianText('duration', medianOf(prepared, selection, 'duration')),
      age: medianText('age', medianOf(prepared, selection, 'age')),
    }),
    [prepared, selection],
  );
  const info = pageInfo('videos');
  return (
    <div class="content">
      <div class="page-head">
        <h1>{info.title}</h1>
        <p>{info.description}</p>
      </div>
      <div style={{ height: '16px' }} />
      <RewatchedCard top={again} first={selection.length === 0 ? null : (selection[0] as number)} />
      <ExtremesCard extremes={extreme} capS={capS} />
      <DistributionCard distribution={durations} median={medians.duration} byYear />
      <DistributionCard distribution={ages} median={medians.age} byYear />
      <DistributionCard distribution={bars} byYear={false} />
      {hasApi ? (
        <>
          <ViewsCard most={most} least={least} coverage={coverage} />
          <DistributionCard
            distribution={views}
            byYear={false}
            note={<ApiNote coverage={coverage} what="Vues connues" />}
          />
          <GemsCard gems={gemList} finished={finished} coverage={coverage} />
        </>
      ) : (
        <NoApi what="Les plus et les moins vues sur YouTube, les vues des vidéos regardées, les pépites" />
      )}
      <div class="card list-card">
        <h3>Toutes les vidéos</h3>
        <div class="sub">
          Selon tous les filtres · tri par chaque colonne (à égalité, l'ordre de la première vue) · clic : la
          fiche
        </div>
        <VideoList indices={selection} rows={rows} />
      </div>
    </div>
  );
}
