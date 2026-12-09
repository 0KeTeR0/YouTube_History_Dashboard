/**
 * The note of every figure of the Data API (P7, D-83): its numbers are today's, not the ones of the time, with
 * the day they were read; and, when the API does not cover the whole selection, how far it does. Without any
 * answer of the API yet, how to get one (README).
 */
import type { ApiCoverage } from '../../core/query/index.ts';
import { formatDay, formatDecimal, plural } from '../format.ts';
import { useData } from '../state/context.ts';

/** Whether the dataset holds any answer of the Data API. */
export function useHasApi(): boolean {
  const { dataset } = useData();
  const { videos, channels } = dataset.report.api;
  return videos.found + videos.missing + channels.found + channels.missing > 0;
}

/** "relevés le 09/12/2026" or "relevés du 09/12/2026 au 10/12/2026". */
export function readDays(from: string, to: string): string {
  return from === to ? `relevés le ${formatDay(from)}` : `relevés du ${formatDay(from)} au ${formatDay(to)}`;
}

/** Without any answer of the API: what to do, in place of the figures of the API (`what`: which ones). */
export function NoApi(props: { what?: string }) {
  const { dataset } = useData();
  const { videos, channels } = dataset.report.api;
  return (
    <div class="banner compact" role="note">
      <span aria-hidden="true">ⓘ</span>
      <div>
        {props.what === undefined ? null : <b>{props.what}</b>}
        Pas encore de données de la YouTube Data API : mettre une clé dans <code>.env</code> (voir le README),
        puis relancer <code>npm start</code>.{' '}
        {videos.pending + channels.pending === 0
          ? ''
          : `${plural(videos.pending, 'vidéo', 'vidéos')} et ${plural(channels.pending, 'chaîne', 'chaînes')} à demander, une seule fois.`}
      </div>
    </div>
  );
}

/**
 * "Chiffres actuels de YouTube, relevés le …, pas ceux de l'époque", then the coverage of the viewings when it
 * is not complete: those of videos unknown to YouTube today, not asked yet, gone.
 */
export function ApiNote(props: { coverage: ApiCoverage; what?: string }) {
  const { dataset } = useData();
  const { fetchedFrom, fetchedTo } = dataset.report.api;
  const { viewings, found, missing, pending, gone } = props.coverage;
  const days = fetchedFrom === null || fetchedTo === null ? '' : `, ${readDays(fetchedFrom, fetchedTo)}`;
  const share = viewings === 0 ? 100 : (found / viewings) * 100;
  const rest = [
    missing === 0
      ? null
      : `${plural(missing, 'visionnage', 'visionnages')} d'une vidéo inconnue de YouTube aujourd'hui`,
    pending === 0 ? null : `${plural(pending, 'visionnage', 'visionnages')} d'une vidéo pas encore demandée`,
    gone === 0 ? null : `${plural(gone, 'visionnage', 'visionnages')} d'une vidéo disparue`,
  ].filter((part) => part !== null);
  return (
    <div class={share < 90 ? 'coverage low' : 'coverage'}>
      Chiffres actuels de YouTube (Data API){days} : pas ceux de l'époque.
      {rest.length === 0 ? null : (
        <>
          {' '}
          {props.what ?? 'Données'} pour <b class="num">{formatDecimal(share)} %</b> des visionnages ;{' '}
          {rest.join(', ')}.
        </>
      )}
    </div>
  );
}
