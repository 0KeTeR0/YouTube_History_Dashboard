/**
 * Console report of the preparation, in French (docs/01-ARCHITECTURE.md §2.1 step 4): backup read, control
 * counts, duration. Counts only: never a title, a channel name nor anything of the backup's tokens.
 */
import { DEFAULT_CAP_S } from '../core/settings.ts';
import { TIME_ZONE } from '../core/time.ts';
import type { IngestResult } from './ingest.ts';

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

export function ingestReportText(result: IngestResult, datasetPath: string): string {
  const { backup } = result;
  const lines = [
    `Sauvegarde : ${backup.name} (créée le ${localDateTime(backup.head.createdAt)}, format version ${backup.head.version})`,
  ];
  for (const file of result.skipped) lines.push(`  écartée : ${file.name} (${file.reason})`);
  if (result.status === 'unchanged') {
    lines.push(
      `Rien à faire : ${datasetPath} est à jour (même sauvegarde, même code). --force pour tout refaire.`,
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
    `Visionnages (vidéo × jour) : ${n(report.viewings)} ; sans heure ${n(report.viewingsWithoutHour)} ; avec barre ${n(report.viewingsWithBar)} ; ouvertures fusionnées (moins d'une heure, deux sources) ${n(report.mergedOpenings)}`,
    `Doublons : ${duplicates}`,
    `Vidéos disparues : ${n(report.goneVideos)} (${n(report.goneViewings)} visionnages)`,
    `Au-delà du plafond par défaut (${DEFAULT_CAP_S / 3600} h) : ${n(report.overCap)} visionnages`,
    `Écartés : ${n(report.orphans.videosWithoutViewing)} vidéo(s) sans visionnage, ${n(report.orphans.channelsWithoutVideo)} chaîne(s) sans vidéo vue ; relevés avant le premier visionnage ${n(report.orphans.readingsBeforeViewing)}, relevés sans valeur ${n(report.orphans.observationsWithoutValue)}`,
    `Dataset écrit : ${datasetPath} (${megabytes(result.bytes)}) en ${seconds(result.totalMs)} (lecture ${seconds(timings.readMs)}, validation ${seconds(timings.validateMs)}, normalisation ${seconds(timings.normalizeMs)}, écriture ${seconds(timings.writeMs)})`,
  );
  return lines.join('\n');
}
