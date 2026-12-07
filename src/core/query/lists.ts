/**
 * Rows of the lists and cards (docs/05-CATALOGUE.md §2): one row per video or per channel of a set of viewings
 * (a selection, possibly sliced), and the viewings of a channel month by month. Pure, one pass over the
 * viewings; never a date parsed (D-19).
 *
 * Completion (D-42): the bar of each viewing (D-17). The completion of a channel is the mean of the bars of its
 * viewings that have one; the progression of a video is the bar of its latest viewing that has one. Viewings
 * without bar do not count, whatever the "without bar" setting of the watched time.
 */
import type { PreparedDataset } from './prepare.ts';

export type VideoRow = {
  /** Index into the dataset's videos. */
  video: number;
  viewings: number;
  watchedS: number;
  firstDayNum: number;
  lastDayNum: number;
  /** Progression: bar of the latest viewing that has one; null when none has. */
  bar: number | null;
};

export type ChannelRow = {
  /** Index into the dataset's channels. */
  channel: number;
  /** Distinct videos. */
  videos: number;
  viewings: number;
  watchedS: number;
  /** Sum and number of the bars of its viewings: completion = barSum / bars. */
  barSum: number;
  bars: number;
  firstDayNum: number;
  lastDayNum: number;
  /** Video of its first and of its last viewing (dataset order: day, then first opening). */
  firstVideo: number;
  lastVideo: number;
};

/** Mean bar of a channel row; null without any bar. */
export function completion(row: { barSum: number; bars: number }): number | null {
  return row.bars === 0 ? null : row.barSum / row.bars;
}

/** One row per video of `indices`, in order of first viewing. */
export function videoRows(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): VideoRow[] {
  const slot = new Int32Array(prepared.dataset.videos.length).fill(-1);
  const rows: VideoRow[] = [];
  for (const index of indices) {
    const video = prepared.video[index] as number;
    const day = prepared.dayNum[index] as number;
    const bar = prepared.bar[index] as number;
    let position = slot[video] as number;
    if (position === -1) {
      position = rows.length;
      slot[video] = position;
      rows.push({ video, viewings: 0, watchedS: 0, firstDayNum: day, lastDayNum: day, bar: null });
    }
    const row = rows[position] as VideoRow;
    row.viewings++;
    row.watchedS += watched[index] as number;
    if (day < row.firstDayNum) row.firstDayNum = day;
    if (day > row.lastDayNum) row.lastDayNum = day;
    // Indices follow the dataset's order: a later bar describes a later viewing.
    if (!Number.isNaN(bar)) row.bar = bar;
  }
  return rows;
}

/** One row per channel of `indices` (gone videos have none), in order of first viewing. */
export function channelRows(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): ChannelRow[] {
  const slot = new Int32Array(prepared.dataset.channels.length).fill(-1);
  const videoSeen = new Uint8Array(prepared.dataset.videos.length);
  const rows: ChannelRow[] = [];
  for (const index of indices) {
    const video = prepared.video[index] as number;
    const channel = prepared.videoChannel[video] as number;
    if (channel < 0) continue;
    const day = prepared.dayNum[index] as number;
    let position = slot[channel] as number;
    if (position === -1) {
      position = rows.length;
      slot[channel] = position;
      rows.push({
        channel,
        videos: 0,
        viewings: 0,
        watchedS: 0,
        barSum: 0,
        bars: 0,
        firstDayNum: day,
        lastDayNum: day,
        firstVideo: video,
        lastVideo: video,
      });
    }
    const row = rows[position] as ChannelRow;
    if (videoSeen[video] === 0) {
      videoSeen[video] = 1;
      row.videos++;
    }
    row.viewings++;
    row.watchedS += watched[index] as number;
    const bar = prepared.bar[index] as number;
    if (!Number.isNaN(bar)) {
      row.barSum += bar;
      row.bars++;
    }
    if (day < row.firstDayNum) {
      row.firstDayNum = day;
      row.firstVideo = video;
    }
    if (day >= row.lastDayNum) {
      row.lastDayNum = day;
      row.lastVideo = video;
    }
  }
  return rows;
}

export type MonthlySeries = {
  /** Every month from the first to the last viewing, both included. */
  months: { year: number; month: number }[];
  viewings: number[];
  watchedS: number[];
};

/** Viewings and watched time of `indices` month by month, months without viewing included. */
export function monthlySeries(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
): MonthlySeries {
  if (indices.length === 0) return { months: [], viewings: [], watchedS: [] };
  const key = (index: number) =>
    (prepared.year[index] as number) * 12 + (prepared.month[index] as number) - 1;
  let first = Number.POSITIVE_INFINITY;
  let last = Number.NEGATIVE_INFINITY;
  for (const index of indices) {
    const month = key(index);
    if (month < first) first = month;
    if (month > last) last = month;
  }
  const length = last - first + 1;
  const viewings = new Array<number>(length).fill(0);
  const watchedS = new Array<number>(length).fill(0);
  for (const index of indices) {
    const position = key(index) - first;
    viewings[position] = (viewings[position] as number) + 1;
    watchedS[position] = (watchedS[position] as number) + (watched[index] as number);
  }
  const months = Array.from({ length }, (_, offset) => ({
    year: Math.floor((first + offset) / 12),
    month: ((first + offset) % 12) + 1,
  }));
  return { months, viewings, watchedS };
}
