/**
 * Columns of a loaded dataset for the query layer (docs/01-ARCHITECTURE.md §2.3, D-21, D-39): one typed array
 * per field the selections read, built once per dataset. Loops of the query layer read these columns and never
 * parse a date (D-19).
 */
import type { Dataset } from '../dataset.ts';
import { dayNumOf, localDay } from '../time.ts';

export type PreparedDataset = {
  dataset: Dataset;
  viewingCount: number;
  /** Per viewing: index of its video. */
  video: Int32Array;
  /** Per viewing: local day number, year, month (1–12). */
  dayNum: Int32Array;
  year: Int32Array;
  month: Int32Array;
  /** Per viewing: bar, NaN when without bar. */
  bar: Float64Array;
  /** Per viewing: day of the week of its local day, 0 = Monday … 6 = Sunday. */
  weekday: Uint8Array;
  /** Per viewing: local hour (0–23) and minute of its first opening, −1 when the hour is unknown. */
  hour: Int8Array;
  minute: Int8Array;
  /** Per viewing: instant of its first opening in ms since the epoch, NaN when unknown (sessions, D-61). */
  atMs: Float64Array;
  /** Per video: duration in seconds, NaN when unknown. */
  videoDuration: Float64Array;
  /** Per video: 1 when gone. */
  videoGone: Uint8Array;
  /** Per video: index of its channel, -1 when none. */
  videoChannel: Int32Array;
  videoIndexById: ReadonlyMap<string, number>;
  channelIndexById: ReadonlyMap<string, number>;
  /**
   * Days covered by the history (D-50): from the first viewing to the local day of the backup (or the last
   * viewing, if later); null without any viewing.
   */
  history: { from: number; to: number } | null;
};

export function prepareDataset(dataset: Dataset): PreparedDataset {
  const { viewings, videos, channels } = dataset;
  const viewingCount = viewings.length;
  const video = new Int32Array(viewingCount);
  const dayNum = new Int32Array(viewingCount);
  const year = new Int32Array(viewingCount);
  const month = new Int32Array(viewingCount);
  const bar = new Float64Array(viewingCount);
  const weekday = new Uint8Array(viewingCount);
  const hour = new Int8Array(viewingCount);
  const minute = new Int8Array(viewingCount);
  const atMs = new Float64Array(viewingCount);
  viewings.forEach((viewing, index) => {
    video[index] = viewing.video;
    dayNum[index] = viewing.dayNum;
    year[index] = viewing.year;
    month[index] = viewing.month;
    bar[index] = viewing.bar ?? Number.NaN;
    weekday[index] = viewing.weekday;
    hour[index] = viewing.hour ?? -1;
    minute[index] = viewing.minute ?? -1;
    // The instants are read here, once per dataset, never in the loops of the figures (D-19).
    atMs[index] = viewing.at === null ? Number.NaN : Date.parse(viewing.at);
  });
  const videoDuration = new Float64Array(videos.length);
  const videoGone = new Uint8Array(videos.length);
  const videoChannel = new Int32Array(videos.length);
  videos.forEach((row, index) => {
    videoDuration[index] = row.durationS ?? Number.NaN;
    videoGone[index] = row.gone ? 1 : 0;
    videoChannel[index] = row.channel ?? -1;
  });
  let history: PreparedDataset['history'] = null;
  if (viewingCount > 0) {
    let first = Number.POSITIVE_INFINITY;
    let last = Number.NEGATIVE_INFINITY;
    for (const day of dayNum) {
      if (day < first) first = day;
      if (day > last) last = day;
    }
    // One instant read once per dataset (D-19: never in a loop).
    const backupDay = dayNumOf(localDay(dataset.sources.backup.createdAt, dataset.timeZone));
    history = { from: first, to: Math.max(last, backupDay) };
  }
  return {
    dataset,
    viewingCount,
    video,
    dayNum,
    year,
    month,
    bar,
    weekday,
    hour,
    minute,
    atMs,
    videoDuration,
    videoGone,
    videoChannel,
    videoIndexById: new Map(videos.map((row, index) => [row.id, index])),
    channelIndexById: new Map(channels.map((row, index) => [row.id, index])),
    history,
  };
}
