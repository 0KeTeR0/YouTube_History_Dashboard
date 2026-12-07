/**
 * Watched time of one viewing (docs/01-ARCHITECTURE.md §3, D-04, D-09, D-18), in whole seconds (D-36):
 *
 * - method `duration`: min(duration, cap);
 * - method `bar`: min(duration × bar / 100, cap); without bar, the whole duration (`noBar: 'full'`, default) or 0
 *   (`noBar: 'none'`);
 * - unknown duration (gone video): 0.
 *
 * The independent recomputation (tools/verify.ts) writes the same formula on its own: keep both identical.
 */
import type { WatchTimeSettings } from './settings.ts';

export function watchedSeconds(
  durationS: number | null,
  bar: number | null,
  settings: WatchTimeSettings,
): number {
  if (durationS === null) return 0;
  let seconds: number;
  if (settings.method === 'duration') seconds = durationS;
  else if (bar !== null) seconds = (durationS * bar) / 100;
  else seconds = settings.noBar === 'full' ? durationS : 0;
  return Math.round(Math.min(seconds, settings.capS));
}
