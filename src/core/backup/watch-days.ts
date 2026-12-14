/**
 * Which days of the history sync an exact viewing covers (rule 5 of YT-Historian, D-33 amended by its D-76):
 * used here only to COUNT the viewings counted twice in a backup written before the fix (D-30), never to remove
 * them (D-08).
 *
 * An exact viewing covers its local day. A viewing from an export of the account's history (Takeout, Data
 * Portability) also covers its UTC day: the YouTube history files about 7 % of the viewings made between local
 * and UTC midnight under their UTC day, the day before (docs/04-SOURCES.md §2). Viewings of the passive tracker
 * do not: they are filed under their local day, and a sync day before one of them can be a real viewing on
 * another device. A viewing read in "My Activity" (YT-Historian D-78) covers its local day and the sync day it
 * dates (`historyDay`), which is its UTC day only when the history filed it there: when the history lists the
 * video on both days, the other day is another viewing.
 *
 * Copied from YT-Historian `src/core/watch-days.ts`, commit 6555a40 (14/12/2026), not imported (D-26).
 * Adaptations: `localDay` comes from ../time.ts; the time zone is always passed by the caller (Europe/Paris,
 * D-28); `isDayCovered` left out (unused).
 */
import { localDay } from '../time.ts';
import type { WatchEventRow, WatchEventSource } from './model.ts';

/** Sources whose exact viewings come from an export of the account's history. */
export const EXPORT_SOURCES = ['takeout', 'portability'] as const satisfies readonly WatchEventSource[];

const isExportSource = (source: string | undefined): boolean =>
  (EXPORT_SOURCES as readonly (string | undefined)[]).includes(source);

type Viewing = Pick<WatchEventRow, 'watchedAt' | 'precision'> & {
  source?: string;
  /** The sync day a 'my_activity' viewing dates (YT-Historian D-78). */
  historyDay?: string | null;
};

/** The days of the history sync that an exact viewing covers (none for a day viewing). */
export function coveredDays(viewing: Viewing, timeZone: string): string[] {
  if (viewing.precision !== 'exact') return [];
  const local = localDay(viewing.watchedAt, timeZone);
  if (viewing.source === 'my_activity') {
    const dated = viewing.historyDay;
    return dated === undefined || dated === null || dated === local ? [local] : [local, dated];
  }
  if (!isExportSource(viewing.source)) return [local];
  const utc = localDay(viewing.watchedAt, 'UTC');
  return utc === local ? [local] : [local, utc];
}

/** The days covered by any of these viewings. */
export function coveredDaySet(viewings: readonly Viewing[], timeZone: string): Set<string> {
  return new Set(viewings.flatMap((viewing) => coveredDays(viewing, timeZone)));
}

/**
 * The history sync's day viewings that an export viewing of the same video covers (YT-Historian D-77): those
 * the old rule 5 added on the day before a viewing made between local and UTC midnight. Viewings of the tracker
 * are left out: a sync day recorded before one of them may be a real viewing.
 */
export function exportCoveredSyncDays<E extends WatchEventRow>(events: readonly E[], timeZone: string): E[] {
  const syncDays = events.filter((event) => event.source === 'history_scrape' && event.precision === 'day');
  if (syncDays.length === 0) return [];
  const videoIds = new Set(syncDays.map((event) => event.videoId));
  const covered = new Map<string, Set<string>>();
  for (const event of events) {
    if (!videoIds.has(event.videoId) || !isExportSource(event.source)) continue;
    const days = covered.get(event.videoId) ?? new Set<string>();
    for (const day of coveredDays(event, timeZone)) days.add(day);
    covered.set(event.videoId, days);
  }
  return syncDays.filter((event) => covered.get(event.videoId)?.has(event.watchedAt) === true);
}
