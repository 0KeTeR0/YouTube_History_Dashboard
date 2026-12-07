/**
 * Search by name (docs/05-CATALOGUE.md §2): case and accents ignored. Names are normalised once per dataset,
 * never in the loops of the lists.
 */
import type { Dataset } from '../../core/dataset.ts';

/** Lower case, without accents. */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export type SearchIndex = {
  /** Normalised title of each video ('' when unknown), index-aligned with the dataset's videos. */
  videoTitles: string[];
  /** Normalised name of each channel ('' when unknown). */
  channelNames: string[];
};

export function searchIndex(dataset: Dataset): SearchIndex {
  return {
    videoTitles: dataset.videos.map((video) => normalizeText(video.title ?? '')),
    channelNames: dataset.channels.map((channel) => normalizeText(channel.name ?? '')),
  };
}

/** A test of a normalised name against the words of a query (every word must appear); null: no query. */
export function queryMatcher(query: string): ((name: string) => boolean) | null {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return null;
  return (name) => words.every((word) => name.includes(word));
}
