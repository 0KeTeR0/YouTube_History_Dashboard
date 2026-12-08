/**
 * Figures of the videos page (docs/05-CATALOGUE.md §7, P4): the most watched again, the extremes (longest under
 * the cap, shortest, oldest). They work on the rows of a selection (period and filters, D-50); ties follow the
 * common rule (D-63). The distributions of duration, age and bar are in classes.ts. Pure (D-19).
 */
import type { VideoRow } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';
import { compareVideos, compareVideosBy, type Top, topBy } from './rank.ts';

/** The videos watched on at least two days, the most watched first (viewings, then watched time). */
export function mostWatchedAgain(rows: readonly VideoRow[], count: number): Top<VideoRow> {
  const again = rows.filter((row) => row.viewings >= 2);
  return topBy(again, compareVideos('viewings'), count, (row) => row.viewings);
}

export type Extremes = {
  /** Longest videos of a duration up to the cap (D-09, D-65), longest first. */
  longest: Top<VideoRow>;
  /** Videos longer than the cap, left out of `longest` (streams with absurd durations, 04-SOURCES §3 E). */
  overCap: number;
  shortest: Top<VideoRow>;
  /** By day of publication, the oldest first. */
  oldest: Top<VideoRow>;
};

/** The extremes of the videos of `rows`; videos of unknown duration or date are left out of each ranking. */
export function extremes(
  prepared: PreparedDataset,
  rows: readonly VideoRow[],
  capS: number,
  count: number,
): Extremes {
  const duration = (row: VideoRow) => prepared.videoDuration[row.video] as number;
  const published = (row: VideoRow) => prepared.videoPublished[row.video] as number;
  let overCap = 0;
  const known: VideoRow[] = [];
  const underCap: VideoRow[] = [];
  const dated: VideoRow[] = [];
  for (const row of rows) {
    if (!Number.isNaN(published(row))) dated.push(row);
    const seconds = duration(row);
    if (Number.isNaN(seconds)) continue;
    known.push(row);
    if (seconds > capS) overCap++;
    else underCap.push(row);
  }
  // One pass per ranking, never a sort of every video (D-21: 200 ms per change of filter).
  return {
    longest: topBy(underCap, compareVideosBy(duration, 'desc'), count, duration),
    overCap,
    shortest: topBy(known, compareVideosBy(duration, 'asc'), count, duration),
    oldest: topBy(dated, compareVideosBy(published, 'asc'), count, published),
  };
}
