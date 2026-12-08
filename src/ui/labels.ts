/** Names shown for slices and panel entries. */
import type { Dataset } from '../core/dataset.ts';
import type { Slice } from '../core/query/index.ts';
import { formatDay, formatHourRange, formatInstant, formatMonth, weekdayLabel } from './format.ts';
import type { PanelEntry } from './state/route.ts';

export function channelName(dataset: Dataset, channelId: string): string {
  return dataset.channels.find((channel) => channel.id === channelId)?.name ?? 'Chaîne sans nom';
}

export function videoTitle(dataset: Dataset, videoId: string): string {
  return dataset.videos.find((video) => video.id === videoId)?.title ?? 'Vidéo disparue';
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
