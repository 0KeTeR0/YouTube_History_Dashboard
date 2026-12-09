/**
 * French display of numbers, durations and days. Days are 'YYYY-MM-DD' strings or day numbers of the dataset
 * (D-19): they are cut, never parsed. Only the instants of the sources (backup, dataset) go through Intl, once.
 */
import { civilOfDayNum } from '../core/query/index.ts';
import { dayOfNum, TIME_ZONE, weekdayOfDayNum } from '../core/time.ts';

const integer = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });

export const formatNumber = (value: number) => integer.format(value);

const oneDecimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/** A count that may be fractional (an average): "3,4", "12", "1 250". */
export const formatDecimal = (value: number) => (Math.abs(value) < 100 ? oneDecimal : integer).format(value);

/** Watched time: "45 s", "12 min", "2 h 05", "4 480 h". */
export function formatWatched(seconds: number): string {
  const s = Math.round(seconds);
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.round(s / 60)} min`;
  if (s < 36_000) {
    const minutes = Math.round(s / 60);
    return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, '0')}`;
  }
  return `${formatNumber(Math.round(s / 3600))} h`;
}

/** Watched time in days, for the key figures: "187 jours". */
export function formatDays(seconds: number): string {
  const days = seconds / 86_400;
  return `${formatNumber(days)} jour${Math.round(days) > 1 ? 's' : ''}`;
}

/** Duration of a video, like YouTube: "4:05", "1:02:09". */
export function formatClock(seconds: number): string {
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${rest}` : `${m}:${rest}`;
}

/** Slider labels: "0", "30 s", "2 min", "1 h 30", "7 j". */
export function formatStep(seconds: number): string {
  if (seconds === 0) return '0';
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${seconds / 60} min`;
  if (seconds >= 86_400 && seconds % 86_400 === 0) return `${seconds / 86_400} j`;
  const h = Math.floor(seconds / 3600);
  const m = (seconds % 3600) / 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD' → 'DD/MM/YYYY'. */
export function formatDay(day: string): string {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;
}

export const formatDayNum = (dayNum: number) => formatDay(dayOfNum(dayNum));

const MONTHS = [
  'janvier',
  'février',
  'mars',
  'avril',
  'mai',
  'juin',
  'juillet',
  'août',
  'septembre',
  'octobre',
  'novembre',
  'décembre',
];

export const monthName = (month: number) => MONTHS[month - 1] ?? String(month);

const WEEKDAYS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

/** Name of a day of the week, 0 = Monday … 6 = Sunday. */
export const weekdayLabel = (weekday: number) => WEEKDAYS[weekday] ?? String(weekday);

/** Name of the day of the week of a day number. */
export const weekdayName = (dayNum: number) => weekdayLabel(weekdayOfDayNum(dayNum));

/** "18 h 05" (a clock time). */
export const formatTime = (hour: number, minute: number) => `${hour} h ${String(minute).padStart(2, '0')}`;

/** "de 23 h à 0 h": one clock hour. */
export const formatHourRange = (hour: number) => `de ${hour} h à ${(hour + 1) % 24} h`;

/** "mardi 12 mars 2024" (a day number, by arithmetic). */
export function formatLongDay(dayNum: number): string {
  const { year, month, day } = civilOfDayNum(dayNum);
  return `${weekdayName(dayNum)} ${day} ${monthName(month)} ${year}`;
}

/** "mars 2024". */
export const formatMonth = (year: number, month: number) => `${monthName(month)} ${year}`;

/** "1er janvier", "8 décembre" (a day number, without its year). */
export function formatDayMonth(dayNum: number): string {
  const { month, day } = civilOfDayNum(dayNum);
  return `${day === 1 ? '1er' : day} ${monthName(month)}`;
}

/** A rank of a channel (feminine): "1re", "2e", "12e". */
export const formatRank = (rank: number) => (rank === 1 ? '1re' : `${formatNumber(rank)}e`);

/** "74 %" (a bar or a share, 0–100). */
export const formatPercent = (value: number) => `${formatNumber(value)} %`;

const dateTime = new Intl.DateTimeFormat('fr-FR', {
  timeZone: TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** An instant of the sources: "07/12/2026 à 20:11" (Europe/Paris). */
export function formatInstant(instant: string): string {
  const parts: Record<string, string> = {};
  for (const part of dateTime.formatToParts(new Date(instant))) parts[part.type] = part.value;
  return `${parts.day}/${parts.month}/${parts.year} à ${parts.hour}:${parts.minute}`;
}

/**
 * A span of days: "12 jours", "5 mois", "1 an", "8 ans et 9 mois" (months of 365,25 / 12 days, counted with half
 * a day of slack: 365 days make a year, not 11 months).
 */
export function formatSpan(days: number): string {
  if (days < 31) return `${formatNumber(days)} jour${days > 1 ? 's' : ''}`;
  const months = Math.floor((days + 0.5) / (365.25 / 12));
  if (months < 12) return `${months} mois`;
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const yearText = `${years} an${years > 1 ? 's' : ''}`;
  return rest === 0 ? yearText : `${yearText} et ${rest} mois`;
}

/** A threshold in days (settings): "7 jours", "6 mois", "18 mois", "1 an", "3 ans". */
export function formatThreshold(days: number): string {
  if (days >= 365 && days % 365 === 0) return `${days / 365} an${days > 365 ? 's' : ''}`;
  if (days >= 28) return `${Math.round(days / (365.25 / 12))} mois`;
  return `${formatNumber(days)} jour${days > 1 ? 's' : ''}`;
}

/** "1 vidéo", "2 vidéos". */
export const plural = (count: number, one: string, many: string) =>
  `${formatNumber(count)} ${count > 1 ? many : one}`;

const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 });

/** "1,2 M", "12,3 k", "850": a count of the Data API (views, subscribers). */
export const formatCompact = (value: number) => compact.format(value);
