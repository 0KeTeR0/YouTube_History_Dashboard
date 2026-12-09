/** Names shown for slices and panel entries. */
import type { Dataset } from '../core/dataset.ts';
import {
  AGE_CLASSES,
  BAR_CLASSES,
  type ClassRange,
  type Dimension,
  DURATION_CLASSES,
  HIDDEN_SUBSCRIBERS,
  LIFESPAN_CLASSES,
  type PathKind,
  type Slice,
  SUBSCRIBER_CLASSES,
  VIEW_CLASSES,
} from '../core/query/index.ts';
import { badgeLabel } from './badges.tsx';
import {
  formatCompact,
  formatDay,
  formatHourRange,
  formatInstant,
  formatMonth,
  formatNumber,
  formatStep,
  weekdayLabel,
} from './format.ts';
import type { PanelEntry } from './state/route.ts';

export function channelName(dataset: Dataset, channelId: string): string {
  return dataset.channels.find((channel) => channel.id === channelId)?.name ?? 'Chaîne sans nom';
}

export function videoTitle(dataset: Dataset, videoId: string): string {
  return dataset.videos.find((video) => video.id === videoId)?.title ?? 'Vidéo disparue';
}

const languageNames = new Intl.DisplayNames(['fr'], { type: 'language', fallback: 'code' });

/** "français", "anglais", "sans paroles" (zxx): the name of a language of the Data API (D-82). */
export function languageName(code: string): string {
  if (code === 'zxx') return 'sans paroles';
  let name: string | undefined;
  try {
    name = languageNames.of(code);
  } catch {}
  // A code the browser cannot name comes back as itself: say it is a code.
  return name === undefined || name === code ? `langue « ${code} »` : name;
}

/** The French name of a YouTube category, by its id. */
export function categoryName(dataset: Dataset, id: string): string {
  return dataset.categories.find((category) => category.id === id)?.name ?? `Catégorie n° ${id}`;
}

/** The French label of a topic, by its id. */
export function topicName(dataset: Dataset, id: string): string {
  return dataset.topics.find((topic) => topic.id === id)?.label ?? id.replaceAll('_', ' ');
}

/** "moins de 1 000", "1 000 à 9 999", "100 millions ou plus": a closed range of counts. */
function countPhrase(range: ClassRange): string {
  if (range.min === null) return `moins de ${formatNumber((range.max as number) + 1)}`;
  if (range.max === null) return `${formatNumber(range.min)} ou plus`;
  return `${formatNumber(range.min)} à ${formatNumber(range.max)}`;
}

/** "< 1 k", "1 k–10 k", "≥ 10 M": short label of a closed range of counts. */
function countLabel(range: ClassRange): string {
  if (range.min === null) return `< ${formatCompact((range.max as number) + 1)}`;
  if (range.max === null) return `≥ ${formatCompact(range.min)}`;
  return `${formatCompact(range.min)}–${formatCompact(range.max + 1)}`;
}

export function sliceLabel(slice: Slice, dataset: Dataset): string {
  switch (slice.kind) {
    case 'day':
      return `Le ${formatDay(slice.day)}`;
    case 'week':
      return `Semaine du ${formatDay(slice.monday)}`;
    case 'month':
      return formatMonth(slice.year, slice.month).replace(/^./, (first) => first.toUpperCase());
    case 'year':
      return `Année ${slice.year}`;
    case 'channel':
      return channelName(dataset, slice.channelId);
    case 'video':
      return videoTitle(dataset, slice.videoId);
    case 'days':
      return slice.from === slice.to
        ? `Le ${formatDay(slice.from)}`
        : `Du ${formatDay(slice.from)} au ${formatDay(slice.to)}`;
    case 'hour':
      return formatHourRange(slice.hour).replace(/^./, (first) => first.toUpperCase());
    case 'weekday':
      return `Les ${weekdayLabel(slice.weekday)}s`;
    case 'session':
      return sessionLabel(slice.from, slice.to);
    case 'duration':
      return `Vidéos ${durationPhrase(slice)}`;
    case 'age':
      return agePhrase(slice);
    case 'bar':
      return `Barre ${barPhrase(slice)}`;
    case 'discovered':
      return discoveredLabel(slice.from, slice.to);
    case 'badge':
      return `Chaînes ${badgeLabel(slice.badge)}`;
    case 'lifespan':
      return lifespanPhrase(slice);
    case 'path':
      return PATH_LABELS[slice.how][1];
    case 'category':
      return `Catégorie « ${categoryName(dataset, slice.category)} »`;
    case 'topic':
      return `Sujet « ${topicName(dataset, slice.topic)} »`;
    case 'language':
      return slice.language === 'zxx' ? 'Vidéos sans paroles' : `Vidéos en ${languageName(slice.language)}`;
    case 'views':
      return `Vidéos de ${countPhrase(slice)} vues (aujourd'hui)`;
    case 'subscribers':
      return `Chaînes de ${countPhrase(slice)} abonnés (aujourd'hui)`;
    case 'hidden':
      return 'Chaînes aux abonnés masqués';
  }
}

/** How a channel was discovered (D-69): short label (legends) and phrase (slices). */
export const PATH_LABELS: Record<PathKind, [string, string]> = {
  alone: ['Seule dans sa séance', 'Découvertes seules dans leur séance'],
  start: ['En début de séance', 'Découvertes en début de séance'],
  known: ['Après une chaîne connue', 'Découvertes juste après une chaîne déjà connue'],
  cascade: ['En cascade', 'Découvertes en cascade, juste après une autre découverte de la séance'],
  gone: ['Après une vidéo disparue', 'Découvertes juste après une vidéo disparue'],
  noHour: ['Sans heure', 'Découvertes dont le premier visionnage n’a pas d’heure'],
  filtered: ['Écartée par un filtre', 'Découvertes dont le premier visionnage est écarté par un filtre'],
};

/** Lifespans of the relationships (LIFESPAN_CLASSES): short label (axes) and phrase (slices). */
const LIFESPAN_LABELS: readonly [string, string][] = [
  ['un seul jour', 'Relations d’un seul jour'],
  ['1–6 j', 'Relations de 1 à 6 jours'],
  ['1–4 sem.', 'Relations de 7 à 29 jours'],
  ['1–3 mois', 'Relations de 1 à 3 mois'],
  ['3–12 mois', 'Relations de 3 à 12 mois'],
  ['1–2 ans', 'Relations de 1 à 2 ans'],
  ['2–5 ans', 'Relations de 2 à 5 ans'],
  ['5 ans et +', 'Relations de 5 ans ou plus'],
];

export const lifespanLabel = (index: number) => LIFESPAN_LABELS[index]?.[0] ?? String(index);

function lifespanPhrase(range: ClassRange): string {
  const known = LIFESPAN_CLASSES.findIndex((candidate) => sameRange(candidate, range));
  const label = LIFESPAN_LABELS[known];
  if (label !== undefined) return label[1];
  if (range.min === null) return `Relations de ${range.max} jours ou moins`;
  if (range.max === null) return `Relations de ${range.min} jours ou plus`;
  return `Relations de ${range.min} à ${range.max} jours`;
}

const sameRange = (a: ClassRange, b: ClassRange) => a.min === b.min && a.max === b.max;

/**
 * Two bounds in seconds, in one unit when they share it: "1–4 min", "1–3 h", "30 min – 1 h" (`joiner` "–"), or
 * "1 à 4 min", "30 min à 1 h" (`joiner` "à").
 */
function durationSpan(min: number, max: number, joiner: '–' | 'à'): string {
  const join = joiner === '–' ? '–' : ' à ';
  if (max < 3600 && min % 60 === 0 && max % 60 === 0) return `${min / 60}${join}${max / 60} min`;
  if (min >= 3600 && min % 3600 === 0 && max % 3600 === 0) return `${min / 3600}${join}${max / 3600} h`;
  return `${formatStep(min)} ${joiner} ${formatStep(max)}`;
}

/** "de 1 min ou moins", "de 1 à 4 min", "de plus de 3 h" (`min` excluded, `max` included). */
function durationPhrase(range: ClassRange): string {
  if (range.min === null) return `de ${formatStep(range.max as number)} ou moins`;
  if (range.max === null) return `de plus de ${formatStep(range.min)}`;
  return `de ${durationSpan(range.min, range.max, 'à')}`;
}

/** Labels of the age classes (AGE_CLASSES), short (axes) and as a phrase (slices). */
const AGE_LABELS: readonly [string, string][] = [
  ['avant', 'Vues avant leur date de publication'],
  ['le jour même', 'Vues le jour de leur publication'],
  ['1 j', 'Vues le lendemain de leur publication'],
  ['2 j', 'Vues 2 jours après leur publication'],
  ['3–7 j', 'Vues 3 à 7 jours après leur publication'],
  ['8–30 j', 'Vues 8 à 30 jours après leur publication'],
  ['1–3 mois', 'Vues 1 à 3 mois après leur publication'],
  ['3–6 mois', 'Vues 3 à 6 mois après leur publication'],
  ['6–12 mois', 'Vues 6 à 12 mois après leur publication'],
  ['1–2 ans', 'Vues 1 à 2 ans après leur publication'],
  ['2–5 ans', 'Vues 2 à 5 ans après leur publication'],
  ['5 ans et +', 'Vues 5 ans ou plus après leur publication'],
];

function agePhrase(range: ClassRange): string {
  const known = AGE_CLASSES.findIndex((candidate) => sameRange(candidate, range));
  const label = AGE_LABELS[known];
  if (label !== undefined) return label[1];
  if (range.min === null) return `Vues jusqu'à ${range.max} jours après leur publication`;
  if (range.max === null) return `Vues ${range.min} jours ou plus après leur publication`;
  return `Vues ${range.min} à ${range.max} jours après leur publication`;
}

/** "de 0 à 10 %", "de 10 à 20 %" (`min` excluded: "10 %" means from 0 to 10 %). */
function barPhrase(range: ClassRange): string {
  return `de ${range.min ?? 0} à ${range.max ?? 100} %`;
}

function discoveredLabel(from: string, to: string): string {
  if (from.slice(5) === '01-01' && to.slice(5) === '12-31' && from.slice(0, 4) === to.slice(0, 4))
    return `Chaînes découvertes en ${from.slice(0, 4)}`;
  if (from === to) return `Chaînes découvertes le ${formatDay(from)}`;
  return `Chaînes découvertes du ${formatDay(from)} au ${formatDay(to)}`;
}

/** Short label of a class (axes of the distributions). */
export function classLabel(dimension: Dimension, index: number): string {
  switch (dimension) {
    case 'duration': {
      const range = DURATION_CLASSES[index] as ClassRange;
      if (range.min === null) return `≤ ${formatStep(range.max as number)}`;
      if (range.max === null) return `> ${formatStep(range.min)}`;
      return durationSpan(range.min, range.max, '–');
    }
    case 'age':
      return AGE_LABELS[index]?.[0] ?? String(index);
    case 'bar': {
      const range = BAR_CLASSES[index] as ClassRange;
      return `${range.min ?? 0}–${range.max ?? 100} %`;
    }
    case 'views':
      return countLabel(VIEW_CLASSES[index] as ClassRange);
    case 'subscribers':
      return index === HIDDEN_SUBSCRIBERS ? 'masqués' : countLabel(SUBSCRIBER_CLASSES[index] as ClassRange);
  }
}

/** "Séance du 12/03/2024 à 20:00 (dernière vidéo ouverte à 21:15)": by the first openings of its viewings. */
function sessionLabel(from: string, to: string): string {
  const start = formatInstant(from);
  if (from === to) return `Séance du ${start}`;
  const last = formatInstant(to);
  const sameDay = last.slice(0, 10) === start.slice(0, 10);
  return `Séance du ${start} (dernière vidéo ouverte ${sameDay ? last.slice(11) : `le ${last}`})`;
}

export function entryLabel(entry: PanelEntry, dataset: Dataset): string {
  switch (entry.kind) {
    case 'detail':
      return entry.slices.map((slice) => sliceLabel(slice, dataset)).join(' · ');
    case 'search':
      return `« ${entry.query} »`;
    case 'channel':
      return channelName(dataset, entry.channelId);
    case 'video':
      return videoTitle(dataset, entry.videoId);
  }
}
