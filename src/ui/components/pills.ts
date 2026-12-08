/**
 * Pills of the side bar (docs/05-CATALOGUE.md §1, D-43): one per active filter, one per watched-time setting
 * away from its default (it changes the figures too), and one for retention thresholds away from their defaults
 * (D-62), one for badge thresholds away from theirs (D-66). A click on a pill takes that one back to its default.
 */
import {
  type BadgeSettings,
  DEFAULT_BADGES,
  DEFAULT_FILTERS,
  DEFAULT_RETENTION,
  DEFAULT_WATCH_TIME,
  type Filters,
  type RetentionSettings,
  type WatchTimeSettings,
} from '../../core/settings.ts';
import { formatDay, formatStep } from '../format.ts';

export type Pill = {
  id: string;
  label: string;
  /** What a click resets. */
  reset:
    | { filters: Partial<Filters> }
    | { watchTime: Partial<WatchTimeSettings> }
    | { retention: RetentionSettings }
    | { badges: BadgeSettings };
};

function periodLabel(period: Filters['period']): string | null {
  switch (period.kind) {
    case 'all':
      return null;
    case 'year':
      return String(period.year);
    case 'last12':
      return '12 derniers mois';
    case 'range':
      return `Du ${formatDay(period.from)} au ${formatDay(period.to)}`;
  }
}

function durationLabel(range: Filters['durationS']): string | null {
  if (range === null || (range.min === null && range.max === null)) return null;
  if (range.min !== null && range.max !== null)
    return `Durée ${formatStep(range.min)} – ${formatStep(range.max)}`;
  if (range.min !== null) return `Durée ≥ ${formatStep(range.min)}`;
  return `Durée ≤ ${formatStep(range.max as number)}`;
}

export function activePills(
  watchTime: WatchTimeSettings,
  filters: Filters,
  retention: RetentionSettings = DEFAULT_RETENTION,
  badges: BadgeSettings = DEFAULT_BADGES,
): Pill[] {
  const pills: Pill[] = [];
  const period = periodLabel(filters.period);
  if (period !== null)
    pills.push({ id: 'period', label: period, reset: { filters: { period: DEFAULT_FILTERS.period } } });
  if (filters.minWatchedS > 0) {
    pills.push({
      id: 'minWatched',
      label: `≥ ${formatStep(filters.minWatchedS)} regardées`,
      reset: { filters: { minWatchedS: DEFAULT_FILTERS.minWatchedS } },
    });
  }
  const duration = durationLabel(filters.durationS);
  if (duration !== null) {
    pills.push({
      id: 'duration',
      label: duration,
      reset: { filters: { durationS: DEFAULT_FILTERS.durationS } },
    });
  }
  if (!filters.includeGone) {
    pills.push({
      id: 'gone',
      label: 'Sans les vidéos disparues',
      reset: { filters: { includeGone: DEFAULT_FILTERS.includeGone } },
    });
  }
  if (watchTime.method !== DEFAULT_WATCH_TIME.method) {
    pills.push({
      id: 'method',
      label: watchTime.method === 'bar' ? 'Effectivement regardé' : 'Durée des vidéos',
      reset: { watchTime: { method: DEFAULT_WATCH_TIME.method } },
    });
  }
  // "Without bar" matters only with the bar method.
  if (watchTime.method === 'bar' && watchTime.noBar !== DEFAULT_WATCH_TIME.noBar) {
    pills.push({
      id: 'noBar',
      label: watchTime.noBar === 'none' ? 'Sans barre : non regardé' : 'Sans barre : vu en entier',
      reset: { watchTime: { noBar: DEFAULT_WATCH_TIME.noBar } },
    });
  }
  if (watchTime.capS !== DEFAULT_WATCH_TIME.capS) {
    pills.push({
      id: 'cap',
      label: `Plafond ${formatStep(watchTime.capS)}`,
      reset: { watchTime: { capS: DEFAULT_WATCH_TIME.capS } },
    });
  }
  if (
    retention.finishedMin !== DEFAULT_RETENTION.finishedMin ||
    retention.abandonedMax !== DEFAULT_RETENTION.abandonedMax ||
    retention.minBars !== DEFAULT_RETENTION.minBars
  ) {
    pills.push({
      id: 'retention',
      label: `Rétention ≥ ${retention.finishedMin} % / ≤ ${retention.abandonedMax} %, ${retention.minBars} barres`,
      reset: { retention: DEFAULT_RETENTION },
    });
  }
  const changed = (Object.keys(DEFAULT_BADGES) as (keyof BadgeSettings)[]).filter(
    (key) => badges[key] !== DEFAULT_BADGES[key],
  ).length;
  if (changed > 0) {
    pills.push({
      id: 'badges',
      label: `Badges : ${changed} seuil${changed > 1 ? 's' : ''} modifié${changed > 1 ? 's' : ''}`,
      reset: { badges: DEFAULT_BADGES },
    });
  }
  return pills;
}
