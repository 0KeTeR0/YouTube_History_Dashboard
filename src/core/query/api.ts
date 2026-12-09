/**
 * Figures of the Data API (P7, docs/05-CATALOGUE.md §2, §5, §7, §9, D-82, D-83): categories, topics and
 * languages of the viewings, in total and year by year; how far the API covers a selection; the videos with the
 * most and the fewest views, the gems; the share of a channel's catalogue I watched, the channels explored the
 * most. Every number of the API is a CURRENT property of a video or a channel (today's views, today's
 * catalogue), not the one of the time: the figures say so. They follow every filter (the selection, D-50).
 * Pure; numbers only (D-19).
 */
import { channelSubscriberClass, SUBSCRIBER_CLASSES } from './classes.ts';
import type { ChannelRow, VideoRow } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';
import { compareChannels, compareVideosBy, type Top, topBy } from './rank.ts';

/** How far the API covers a set of viewings (gone videos are never asked, D-80). */
export type ApiCoverage = {
  viewings: number;
  /** Viewings of a video the API answered for, of one it does not know (any more), not asked yet, gone. */
  found: number;
  missing: number;
  pending: number;
  gone: number;
};

export function apiCoverage(prepared: PreparedDataset, indices: Uint32Array): ApiCoverage {
  const coverage = { viewings: indices.length, found: 0, missing: 0, pending: 0, gone: 0 };
  const { video, videoApi, videoGone } = prepared;
  for (const index of indices) {
    const v = video[index] as number;
    const state = videoApi[v] as number;
    if (state === 2) coverage.found++;
    else if (state === 1) coverage.missing++;
    else if (videoGone[v] === 1) coverage.gone++;
    else coverage.pending++;
  }
  return coverage;
}

/** The same, by the channel of the video: what the API knows of the channel (no channel: a gone video). */
export function channelCoverage(prepared: PreparedDataset, indices: Uint32Array): ApiCoverage {
  const coverage = { viewings: indices.length, found: 0, missing: 0, pending: 0, gone: 0 };
  const { video, videoChannel, channelApi } = prepared;
  for (const index of indices) {
    const channel = videoChannel[video[index] as number] as number;
    if (channel < 0) {
      coverage.gone++;
      continue;
    }
    const state = channelApi[channel] as number;
    if (state === 2) coverage.found++;
    else if (state === 1) coverage.missing++;
    else coverage.pending++;
  }
  return coverage;
}

/** What a label distribution sorts: the category of the video, or its language. */
export type LabelDimension = 'category' | 'language';

export type LabelDistribution = {
  dimension: LabelDimension;
  /** Per label (index into `dataset.categories` or `languages`): viewings and watched seconds. */
  viewings: Int32Array;
  watchedS: Float64Array;
  /** Viewings with a label, and without (unknown, or not given by the API). */
  classified: number;
  unclassified: number;
  /** Years of the classified viewings, ascending; per year × label (row-major) viewings and watched seconds. */
  years: number[];
  byYear: { viewings: Int32Array; watchedS: Float64Array };
};

/** The labels of a dimension, as many as the column's indices. */
export const labelCount = (prepared: PreparedDataset, dimension: LabelDimension) =>
  dimension === 'category' ? prepared.dataset.categories.length : prepared.languages.length;

/** The viewings of `indices` by category or language of their video, in total and year by year. */
export function labelDistribution(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  dimension: LabelDimension,
): LabelDistribution {
  const column = dimension === 'category' ? prepared.videoCategory : prepared.videoLanguage;
  const count = labelCount(prepared, dimension);
  const viewings = new Int32Array(count);
  const watchedS = new Float64Array(count);
  let firstYear = Number.POSITIVE_INFINITY;
  let lastYear = Number.NEGATIVE_INFINITY;
  let unclassified = 0;
  for (const index of indices) {
    const k = column[prepared.video[index] as number] as number;
    if (k < 0) {
      unclassified++;
      continue;
    }
    viewings[k] = (viewings[k] as number) + 1;
    watchedS[k] = (watchedS[k] as number) + (watched[index] as number);
    const year = prepared.year[index] as number;
    if (year < firstYear) firstYear = year;
    if (year > lastYear) lastYear = year;
  }
  const classified = indices.length - unclassified;
  const years =
    classified === 0
      ? []
      : Array.from({ length: lastYear - firstYear + 1 }, (_, offset) => firstYear + offset);
  const byYear = {
    viewings: new Int32Array(years.length * count),
    watchedS: new Float64Array(years.length * count),
  };
  if (classified > 0) {
    for (const index of indices) {
      const k = column[prepared.video[index] as number] as number;
      if (k < 0) continue;
      const cell = ((prepared.year[index] as number) - firstYear) * count + k;
      byYear.viewings[cell] = (byYear.viewings[cell] as number) + 1;
      byYear.watchedS[cell] = (byYear.watchedS[cell] as number) + (watched[index] as number);
    }
  }
  return { dimension, viewings, watchedS, classified, unclassified, years, byYear };
}

/** The labels of a distribution by `metric`, largest first, the empty ones left out (ties: the other measure). */
export function rankedLabels(
  distribution: { viewings: ArrayLike<number>; watchedS: ArrayLike<number> },
  metric: 'videos' | 'watched',
): number[] {
  const value = (k: number) =>
    metric === 'videos' ? (distribution.viewings[k] as number) : (distribution.watchedS[k] as number);
  const other = (k: number) =>
    metric === 'videos' ? (distribution.watchedS[k] as number) : (distribution.viewings[k] as number);
  const labels: number[] = [];
  for (let k = 0; k < distribution.viewings.length; k++)
    if ((distribution.viewings[k] as number) > 0) labels.push(k);
  return labels.sort((a, b) => value(b) - value(a) || other(b) - other(a) || a - b);
}

export type TopicDistribution = {
  /** Per topic (index into `dataset.topics`): viewings and watched seconds; a viewing counts for each topic. */
  viewings: Int32Array;
  watchedS: Float64Array;
  /** Viewings of a video with at least one topic, and the watched time of those; viewings without. */
  withTopic: number;
  withTopicS: number;
  withoutTopic: number;
};

/** The viewings of `indices` by topic of their video: one viewing counts fully for each of its topics (D-82). */
export function topicDistribution(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): TopicDistribution {
  const count = prepared.dataset.topics.length;
  const viewings = new Int32Array(count);
  const watchedS = new Float64Array(count);
  const { videoTopicStart, videoTopics } = prepared;
  let withTopic = 0;
  let withTopicS = 0;
  for (const index of indices) {
    const video = prepared.video[index] as number;
    const start = videoTopicStart[video] as number;
    const end = videoTopicStart[video + 1] as number;
    if (start === end) continue;
    const seconds = watched[index] as number;
    withTopic++;
    withTopicS += seconds;
    for (let at = start; at < end; at++) {
      const k = videoTopics[at] as number;
      viewings[k] = (viewings[k] as number) + 1;
      watchedS[k] = (watchedS[k] as number) + seconds;
    }
  }
  return { viewings, watchedS, withTopic, withTopicS, withoutTopic: indices.length - withTopic };
}

/** Rows of the videos whose current views are known. */
const withViews = (prepared: PreparedDataset, rows: readonly VideoRow[]) =>
  rows.filter((row) => !Number.isNaN(prepared.videoViews[row.video] as number));

/** The `count` videos of `rows` with the most (`desc`) or the fewest (`asc`) current views. */
export function viewRanking(
  prepared: PreparedDataset,
  rows: readonly VideoRow[],
  order: 'asc' | 'desc',
  count: number,
): Top<VideoRow> {
  const views = (row: VideoRow) => prepared.videoViews[row.video] as number;
  return topBy(withViews(prepared, rows), compareVideosBy(views, order), count, views);
}

/** Thresholds of a gem (D-83): fewer views than this, and watched again or to the end. */
export const GEM_MAX_VIEWS = 10_000;
export const GEM_FINISHED_BAR = 90;

/**
 * The gems (D-83): videos of the selection with fewer than 10 000 current views that I watched on at least two
 * days, or to the end (a bar of 90 % or more on one viewing of the selection); the fewest views first. `rows`
 * are the rows of `indices`.
 */
export function gems(
  prepared: PreparedDataset,
  indices: Uint32Array,
  rows: readonly VideoRow[],
  count: number,
): Top<VideoRow> & { total: number } {
  const finished = finishedVideos(prepared, indices);
  const views = (row: VideoRow) => prepared.videoViews[row.video] as number;
  const kept = rows.filter((row) => {
    const value = views(row);
    return !Number.isNaN(value) && value < GEM_MAX_VIEWS && (row.viewings >= 2 || finished[row.video] === 1);
  });
  return { ...topBy(kept, compareVideosBy(views, 'asc'), count, views), total: kept.length };
}

/** Per video: 1 when one of its viewings of `indices` has a bar of 90 % or more (watched to the end). */
export function finishedVideos(prepared: PreparedDataset, indices: Uint32Array): Uint8Array {
  const finished = new Uint8Array(prepared.dataset.videos.length);
  for (const index of indices) {
    if ((prepared.bar[index] as number) >= GEM_FINISHED_BAR) finished[prepared.video[index] as number] = 1;
  }
  return finished;
}

/** The share of a channel's catalogue I watched: `seen` of its `total` videos today (D-83). */
export type Catalogue = {
  seen: number;
  /** Its public videos today, Shorts and lives included; null when unknown (or zero). */
  total: number | null;
  /** seen / total, null when the total is unknown; above 1 when I watched more than it has today. */
  share: number | null;
};

export function catalogue(prepared: PreparedDataset, channel: number, seen: number): Catalogue {
  const total = prepared.channelVideoCount[channel] as number;
  if (Number.isNaN(total) || total <= 0) return { seen, total: null, share: null };
  return { seen, total, share: seen / total };
}

/** A channel needs at least this many videos in its catalogue to rank among the most explored (D-83). */
export const EXPLORED_MIN_CATALOGUE = 10;

/**
 * The `count` channels of `rows` whose catalogue I explored the most: the largest share, counted 100 % above
 * 100 %, among those of at least 10 videos today; ties: the most videos seen, then the watched time.
 */
export function mostExplored(
  prepared: PreparedDataset,
  rows: readonly ChannelRow[],
  count: number,
): Top<ChannelRow> {
  const share = (row: ChannelRow) =>
    Math.min(1, row.videos / (prepared.channelVideoCount[row.channel] as number));
  const eligible = rows.filter((row) => {
    const total = prepared.channelVideoCount[row.channel] as number;
    return !Number.isNaN(total) && total >= EXPLORED_MIN_CATALOGUE;
  });
  const tie = compareChannels('videos');
  return topBy(eligible, (a, b) => share(b) - share(a) || tie(a, b), count, share);
}

/** Channels of `rows` per class of subscribers (SUBSCRIBER_CLASSES, the hidden ones last), and the unknown. */
export function channelsBySubscribers(
  prepared: PreparedDataset,
  rows: readonly ChannelRow[],
): { counts: Int32Array; unknown: number } {
  const counts = new Int32Array(SUBSCRIBER_CLASSES.length);
  let unknown = 0;
  for (const row of rows) {
    const k = channelSubscriberClass(prepared, row.channel);
    if (k < 0) unknown++;
    else counts[k] = (counts[k] as number) + 1;
  }
  return { counts, unknown };
}

/** The local days of the oldest and the newest answer of the API in the dataset; null without any. */
export function apiDays(prepared: PreparedDataset): { from: string; to: string } | null {
  const { fetchedFrom, fetchedTo } = prepared.dataset.report.api;
  return fetchedFrom === null || fetchedTo === null ? null : { from: fetchedFrom, to: fetchedTo };
}
