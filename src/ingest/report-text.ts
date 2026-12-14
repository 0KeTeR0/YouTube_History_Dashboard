/**
 * Console report of the preparation, in French (docs/01-ARCHITECTURE.md §2.1 step 4): backup read, control
 * counts, the Data API (units spent, what remains to ask, P7), duration. Counts only: never a title, a channel
 * name, anything of the backup's tokens, nor the key of the Data API.
 */
import { DEFAULT_CAP_S } from '../core/settings.ts';
import { TIME_ZONE } from '../core/time.ts';
import type { ApiStatus, IngestResult } from './ingest.ts';

const n = (value: number) => value.toLocaleString('fr-FR');
const seconds = (ms: number) => `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`;
const megabytes = (bytes: number) =>
  `${(bytes / 1_000_000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;

export function localDateTime(instant: string): string {
  return new Intl.DateTimeFormat('fr-FR', {
    timeZone: TIME_ZONE,
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(instant));
}

const dayMonth = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;

/** What remains to ask the API, and for about how many units. */
function pendingText(api: ApiStatus): string | null {
  const { videos, channels, categories, units } = api.pending;
  if (videos + channels + categories === 0) return null;
  const parts = [
    videos === 0 ? null : `${n(videos)} vidéo(s)`,
    channels === 0 ? null : `${n(channels)} chaîne(s)`,
    categories === 0 ? null : `${n(categories)} catégorie(s)`,
  ].filter((part) => part !== null);
  return `  à demander : ${parts.join(', ')}, environ ${n(units)} unité(s) de quota.`;
}

/** The Data API's lines of the report (D-78). */
export function apiReportLines(api: ApiStatus): string[] {
  const pending = pendingText(api);
  const quota = `jour de quota du ${dayMonth(api.quota.day)} : ${n(api.quota.units)} sur ${n(api.budget)} unités du budget`;
  const lines: string[] = [];
  if (api.mode === 'no-key') {
    lines.push("Data API : pas de clé (YOUTUBE_API_KEY dans .env, voir le README) : pas d'enrichissement.");
  } else if (api.mode === 'no-api') {
    lines.push('Data API : aucun appel (--no-api).');
  } else if (api.run === null) {
    if (pending === null) lines.push('Data API : rien de nouveau à demander (0 unité).');
    else if (api.quota.exhausted) lines.push(`Data API : quota du jour épuisé, aucun appel (${quota}).`);
    else lines.push(`Data API : budget du jour atteint, aucun appel (${quota}).`);
  } else {
    const { run } = api;
    const counts = (label: string, c: { asked: number; found: number; missing: number }) =>
      c.asked === 0 ? null : `${label} ${n(c.found)} reçue(s), ${n(c.missing)} inconnue(s) de YouTube`;
    const got = [
      counts('vidéos', run.videos),
      counts('chaînes', run.channels),
      counts('catégories', run.categories),
    ].filter((part) => part !== null);
    lines.push(
      `Data API : ${n(run.units)} unité(s) dépensée(s) (${quota})${got.length === 0 ? '' : ` ; ${got.join(' ; ')}`}.`,
    );
    if (run.stop !== null) lines.push(`Data API arrêtée : ${run.stop.message} Ce qui est reçu est gardé.`);
  }
  if (pending !== null) lines.push(pending);
  return lines;
}

export function ingestReportText(result: IngestResult, datasetPath: string): string {
  const { backup } = result;
  const lines = [
    `Sauvegarde : ${backup.name} (créée le ${localDateTime(backup.head.createdAt)}, format version ${backup.head.version})`,
  ];
  for (const file of result.skipped) lines.push(`  écartée : ${file.name} (${file.reason})`);
  if (result.status === 'unchanged') {
    lines.push(
      `Rien à faire : ${datasetPath} est à jour (même sauvegarde, même cache de la Data API, même code). --force pour tout refaire.`,
      ...apiReportLines(result.api),
    );
    return lines.join('\n');
  }
  const { report, timings } = result;
  const duplicates =
    report.duplicates === 0
      ? 'aucun'
      : `${n(report.duplicates)} jour(s) de synchro couverts par un visionnage du Takeout, dont ${n(report.duplicateViewings)} visionnage(s) compté(s) deux fois : signalés, gardés (D-30). Mettre à jour YT-Historian les retire de ses prochaines sauvegardes.`;
  lines.push(
    `Lignes lues : ${n(report.rows.videos)} vidéos, ${n(report.rows.channels)} chaînes, ${n(report.rows.watchEvents)} événements de visionnage, ${n(report.rows.progressObservations)} relevés de progression`,
    `Visionnages (vidéo × jour) : ${n(report.viewings)} ; sans heure ${n(report.viewingsWithoutHour)} ; heure par « Mon activité » ${n(report.hourFromActivity)} ; avec barre ${n(report.viewingsWithBar)} ; ouvertures fusionnées (moins d'une heure, deux sources) ${n(report.mergedOpenings)}`,
    `Doublons : ${duplicates}`,
    `Vidéos disparues : ${n(report.goneVideos)} (${n(report.goneViewings)} visionnages)`,
    `Au-delà du plafond par défaut (${DEFAULT_CAP_S / 3600} h) : ${n(report.overCap)} visionnages`,
    `Écartés : ${n(report.orphans.videosWithoutViewing)} vidéo(s) sans visionnage, ${n(report.orphans.channelsWithoutVideo)} chaîne(s) sans vidéo vue ; relevés avant le premier visionnage ${n(report.orphans.readingsBeforeViewing)}, relevés sans valeur ${n(report.orphans.observationsWithoutValue)}`,
    ...apiReportLines(result.api),
    `Enrichies par la Data API : ${n(report.api.videos.found)} vidéos (${n(report.api.videos.missing)} inconnues de YouTube ; les disparues ne sont jamais demandées), ${n(report.api.channels.found)} chaînes (${n(report.api.channels.missing)} inconnues de YouTube)`,
    `Dataset écrit : ${datasetPath} (${megabytes(result.bytes)}) en ${seconds(result.totalMs)} (lecture ${seconds(timings.readMs)}, validation ${seconds(timings.validateMs)}, normalisation ${seconds(timings.normalizeMs)}, Data API ${seconds(timings.apiMs)}, écriture ${seconds(timings.writeMs)})`,
  );
  return lines.join('\n');
}
