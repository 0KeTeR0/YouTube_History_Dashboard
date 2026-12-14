/**
 * Normalisation of a validated backup into the dataset's tables (docs/01-ARCHITECTURE.md §2.1 steps 3–4, §3):
 *
 * - a VIEWING is a video × a local day (Europe/Paris, D-16, D-28), whatever the source: the exact openings and
 *   the history sync's day entry of a video on the same local day make one viewing;
 * - its hour is that of its first exact opening; `opens` counts its exact openings, two of different sources
 *   less than an hour apart being one opening seen twice (D-35, rule 6 of YT-Historian). An exact opening is a
 *   viewing of the tracker, of the Takeout of YT-Historian's v1, or one that YT-Historian dated by reading
 *   Google's "My Activity" (source 'my_activity', D-85): it removed the sync day it dates, so that viewing is
 *   one video × its local day like any other;
 * - its bar follows D-17 (src/ingest/bar.ts, D-33);
 * - every date field is precomputed (D-19);
 * - a GONE video has neither channel nor duration (01 §3, D-34); videos without viewing and channels without a
 *   kept video are left out (D-34) and counted;
 * - viewings counted twice by a backup written before YT-Historian's fix are counted, not removed (D-30).
 *
 * Only `channels`, `videos`, `watchEvents` and `progressObservations` are read: nothing else of the backup
 * (settings, tokens, logs) reaches the result (01 §6.1).
 */
import type { BackupData } from '../core/backup/backup.ts';
import type { WatchEventRow, WatchEventSource } from '../core/backup/model.ts';
import { exportCoveredSyncDays } from '../core/backup/watch-days.ts';
import type { DatasetChannel, DatasetReport, DatasetVideo, DatasetViewing } from '../core/dataset.ts';
import { DEFAULT_CAP_S } from '../core/settings.ts';
import { dayFields, instantFieldsReader } from '../core/time.ts';
import { attributeBars, observationValue, type Reading } from './bar.ts';

/** Exact openings of two different sources this close are one opening seen twice (YT-Historian rule 6). */
export const SAME_OPENING_MS = 3_600_000;

/** A channel, a video and the report as the backup gives them: the Data API adds the rest (api-fields.ts). */
export type BackupChannel = Omit<DatasetChannel, 'api'>;
export type BackupVideo = Omit<DatasetVideo, 'api'>;
export type BackupReport = Omit<DatasetReport, 'api'>;

export type NormalizedData = {
  channels: BackupChannel[];
  videos: BackupVideo[];
  viewings: DatasetViewing[];
  report: BackupReport;
};

type ViewingDraft = {
  videoId: string;
  day: string;
  dayNum: number;
  year: number;
  month: number;
  weekday: number;
  /** Exact events, with their instant in ms. */
  exact: { ms: number; event: WatchEventRow }[];
  dayEvents: WatchEventRow[];
  sources: Set<WatchEventSource>;
};

/** Number of openings among exact events of one day: the same opening seen by two sources counts once. */
function countOpenings(exact: readonly { ms: number; event: WatchEventRow }[]): number {
  const sorted = [...exact].sort((a, b) => a.ms - b.ms);
  let kept: { ms: number; event: WatchEventRow } | undefined;
  let openings = 0;
  for (const item of sorted) {
    const sameOpening =
      kept !== undefined && kept.event.source !== item.event.source && item.ms - kept.ms <= SAME_OPENING_MS;
    if (!sameOpening) {
      kept = item;
      openings++;
    }
  }
  return openings;
}

const compareText = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export function normalizeBackup(data: BackupData, timeZone: string): NormalizedData {
  const instantFields = instantFieldsReader(timeZone);

  // Viewings: one per video and local day.
  const drafts = new Map<string, ViewingDraft>();
  const draftsByVideo = new Map<string, ViewingDraft[]>();
  for (const event of data.watchEvents) {
    const fields = event.precision === 'exact' ? instantFields(event.watchedAt) : dayFields(event.watchedAt);
    const key = `${event.videoId} ${fields.day}`;
    let draft = drafts.get(key);
    if (draft === undefined) {
      draft = {
        videoId: event.videoId,
        day: fields.day,
        dayNum: fields.dayNum,
        year: fields.year,
        month: fields.month,
        weekday: fields.weekday,
        exact: [],
        dayEvents: [],
        sources: new Set(),
      };
      drafts.set(key, draft);
      const list = draftsByVideo.get(event.videoId);
      if (list === undefined) draftsByVideo.set(event.videoId, [draft]);
      else list.push(draft);
    }
    if (event.precision === 'exact') draft.exact.push({ ms: Date.parse(event.watchedAt), event });
    else draft.dayEvents.push(event);
    draft.sources.add(event.source);
  }
  for (const list of draftsByVideo.values()) list.sort((a, b) => a.dayNum - b.dayNum);

  // Readings of the bar, by video.
  const durationOf = new Map(data.videos.map((video) => [video.videoId, video.durationS]));
  const readingsByVideo = new Map<string, Reading[]>();
  let observationsWithoutValue = 0;
  for (const row of data.progressObservations) {
    const value = observationValue(row, durationOf.get(row.videoId) ?? null);
    if (value === undefined) {
      observationsWithoutValue++;
      continue;
    }
    const list = readingsByVideo.get(row.videoId) ?? [];
    for (const instant of [row.observedAt, row.confirmedAt]) {
      list.push({ ms: Date.parse(instant), dayNum: instantFields(instant).dayNum, id: row.id, value });
    }
    readingsByVideo.set(row.videoId, list);
  }

  // Videos kept (with at least one viewing), sorted by id; their channels, sorted by id.
  const keptVideos = data.videos
    .filter((video) => draftsByVideo.has(video.videoId))
    .sort((a, b) => compareText(a.videoId, b.videoId));
  const channelRows = new Map(data.channels.map((channel) => [channel.channelId, channel]));
  const keptChannelIds = [
    ...new Set(keptVideos.flatMap((video) => (video.channelId === null ? [] : [video.channelId]))),
  ].sort(compareText);
  const channelIndex = new Map(keptChannelIds.map((id, index) => [id, index]));
  const fallbackNames = new Map<string, string>();
  for (const video of data.videos) {
    if (video.channelId !== null && video.channelName !== null && !fallbackNames.has(video.channelId)) {
      fallbackNames.set(video.channelId, video.channelName);
    }
  }
  const channels: BackupChannel[] = keptChannelIds.map((id) => {
    const row = channelRows.get(id);
    return {
      id,
      name: row?.name ?? fallbackNames.get(id) ?? null,
      avatarUrl: row?.avatarUrl ?? null,
    };
  });

  const covered = new Set(exportCoveredSyncDays(data.watchEvents, timeZone).map((event) => event.id));

  const videos: BackupVideo[] = [];
  const viewingRows: { viewing: DatasetViewing; ms: number }[] = [];
  let readingsBeforeViewing = 0;
  let mergedOpenings = 0;
  let viewingsWithoutHour = 0;
  let hourFromActivity = 0;
  let viewingsWithBar = 0;
  let duplicateViewings = 0;
  let goneVideos = 0;
  let goneViewings = 0;
  let overCap = 0;
  for (const video of keptVideos) {
    const videoIndex = videos.length;
    const list = draftsByVideo.get(video.videoId) ?? [];
    const attribution = attributeBars(
      list.map((draft) => draft.dayNum),
      readingsByVideo.get(video.videoId) ?? [],
    );
    readingsBeforeViewing += attribution.unattributed;
    const gone = video.channelId === null && video.durationS === null;
    if (gone) {
      goneVideos++;
      goneViewings += list.length;
    }
    const published = video.publishedAt === null ? null : instantFields(video.publishedAt);
    videos.push({
      id: video.videoId,
      title: video.title,
      channel: video.channelId === null ? null : (channelIndex.get(video.channelId) ?? null),
      durationS: video.durationS,
      publishedAt: video.publishedAt,
      publishedDay: published?.day ?? null,
      publishedDayNum: published?.dayNum ?? null,
      kind: video.kind,
      gone,
      lastBar: attribution.lastBar,
    });
    list.forEach((draft, position) => {
      const first = draft.exact.reduce<{ ms: number; event: WatchEventRow } | undefined>(
        (earliest, item) => (earliest === undefined || item.ms < earliest.ms ? item : earliest),
        undefined,
      );
      const at = first === undefined ? null : instantFields(first.event.watchedAt);
      const opens = countOpenings(draft.exact);
      mergedOpenings += draft.exact.length - opens;
      const bar = attribution.bars[position] ?? null;
      if (first?.event.source === 'my_activity') hourFromActivity++;
      if (first === undefined) {
        viewingsWithoutHour++;
        if (draft.dayEvents.some((event) => covered.has(event.id))) duplicateViewings++;
      }
      if (bar !== null) viewingsWithBar++;
      if (video.durationS !== null && video.durationS > DEFAULT_CAP_S) overCap++;
      viewingRows.push({
        ms: first?.ms ?? Number.MIN_SAFE_INTEGER,
        viewing: {
          video: videoIndex,
          day: draft.day,
          dayNum: draft.dayNum,
          year: draft.year,
          month: draft.month,
          weekday: draft.weekday,
          at: first === undefined ? null : first.event.watchedAt,
          hour: at?.hour ?? null,
          minute: at?.minute ?? null,
          opens,
          sources: [...draft.sources].sort(compareText),
          bar,
        },
      });
    });
  }
  // By day, then first opening (day-only viewings first), then video.
  viewingRows.sort(
    (a, b) => a.viewing.dayNum - b.viewing.dayNum || a.ms - b.ms || a.viewing.video - b.viewing.video,
  );
  const viewings = viewingRows.map((row) => row.viewing);

  const report: BackupReport = {
    rows: {
      channels: data.channels.length,
      videos: data.videos.length,
      watchEvents: data.watchEvents.length,
      progressObservations: data.progressObservations.length,
    },
    viewings: viewings.length,
    viewingsWithoutHour,
    hourFromActivity,
    viewingsWithBar,
    mergedOpenings,
    duplicates: covered.size,
    duplicateViewings,
    goneVideos,
    goneViewings,
    overCap,
    orphans: {
      videosWithoutViewing: data.videos.length - keptVideos.length,
      channelsWithoutVideo: data.channels.length - channels.length,
      readingsBeforeViewing,
      observationsWithoutValue,
    },
  };
  return { channels, videos, viewings, report };
}
