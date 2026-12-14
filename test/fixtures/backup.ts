/**
 * Synthetic YT-Historian backups for the tests (D-24, D-25): invented ids, titles and names, built by functions,
 * never taken from real data. Ids: videos `vid00000001`, channels `UC` + 22 invented characters.
 */
import { gzipSync } from 'node:zlib';

export const videoId = (n: number) => `vid${String(n).padStart(8, '0')}`;
export const channelId = (n: number) => `UC${String(n).padStart(22, '0')}`;

const STAMP = '2026-12-01T10:00:00.000Z';

export type Row = Record<string, unknown>;

export function channel(n: number, overrides: Row = {}): Row {
  return {
    channelId: channelId(n),
    name: `Chaîne ${n}`,
    avatarUrl: `https://yt3.example.invalid/${n}.jpg`,
    enrichedAt: null,
    ...overrides,
  };
}

/** A video of channel `channelN` (null: a gone video, without channel nor duration). */
export function video(n: number, channelN: number | null, overrides: Row = {}): Row {
  const gone = channelN === null;
  return {
    videoId: videoId(n),
    title: gone ? null : `Vidéo ${n}`,
    channelId: gone ? null : channelId(channelN),
    channelName: gone ? null : `Chaîne ${channelN}`,
    durationS: gone ? null : 600,
    publishedAt: gone ? null : '2020-01-15T12:00:00.000Z',
    kind: gone ? 'unknown' : 'video',
    availability: gone ? 'unavailable' : 'available',
    metaSource: gone ? null : 'data_api',
    enrichedAt: null,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  };
}

let nextId = 1;

/**
 * A viewing YT-Historian dated by reading "My Activity" (format version 3): its instant, the sync day it dates
 * (its local day by default) and the devices.
 */
export function activity(
  n: number,
  watchedAt: string,
  historyDay: string,
  devices: string[] | null = ['Web'],
): Row {
  return {
    id: nextId++,
    videoId: videoId(n),
    watchedAt,
    precision: 'exact',
    source: 'my_activity',
    devices,
    historyDay,
  };
}

/** An exact watch event (instant) or a day event ('YYYY-MM-DD', from the history sync). */
export function watch(n: number, watchedAt: string, source?: string): Row {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(watchedAt);
  return {
    id: nextId++,
    videoId: videoId(n),
    watchedAt,
    precision: day ? 'day' : 'exact',
    source: source ?? (day ? 'history_scrape' : 'takeout'),
  };
}

/** A progress observation of the history sync: the bar `percent` (null: no bar), seen at `observedAt`. */
export function observation(n: number, observedAt: string, percent: number | null, overrides: Row = {}): Row {
  return {
    id: nextId++,
    videoId: videoId(n),
    observedAt,
    confirmedAt: observedAt,
    percent,
    positionS: null,
    durationS: null,
    source: 'history_scrape',
    syncRunId: null,
    ...overrides,
  };
}

export const SECRET_TOKEN = 'TOKEN-must-never-leave-the-backup-0123456789';

export type BackupTables = {
  channels?: Row[];
  videos?: Row[];
  watchEvents?: Row[];
  progressObservations?: Row[];
  removalTokens?: Row[];
};

/**
 * A whole backup document (version 2 by default; version 1 has no `removalAttempts`; version 3 gives every
 * viewing `devices` and `historyDay`, null unless the row sets them).
 */
export function backupDocument(
  tables: BackupTables,
  meta: { version?: number; createdAt?: string; settings?: Row | null } = {},
): Row {
  const version = meta.version ?? 2;
  const data: Record<string, Row[]> = {
    channels: tables.channels ?? [],
    videos: tables.videos ?? [],
    watchEvents: (tables.watchEvents ?? []).map((row) =>
      version >= 3 ? { devices: null, historyDay: null, ...row } : row,
    ),
    progressObservations: tables.progressObservations ?? [],
    removals: [],
    removalTokens: tables.removalTokens ?? [],
    syncRuns: [],
    healthEvents: [],
  };
  if (version !== 1) data.removalAttempts = [];
  return {
    format: 'yt-historian-backup',
    version,
    createdAt: meta.createdAt ?? '2026-12-07T19:00:00.000Z',
    origin: 'auto',
    appVersion: '2.0.0',
    counts: Object.fromEntries(Object.entries(data).map(([table, rows]) => [table, rows.length])),
    settings: meta.settings === undefined ? { feed: { minPercent: 11 } } : meta.settings,
    data,
  };
}

export function gzipJson(document: unknown): Uint8Array {
  return gzipSync(Buffer.from(JSON.stringify(document), 'utf8'));
}

/** A small backup covering the usual cases: two channels, a gone video, a token, a progress observation. */
export function sampleTables(): BackupTables {
  return {
    channels: [channel(1), channel(2), channel(3)],
    videos: [video(1, 1), video(2, 1, { durationS: 4 * 3600 }), video(3, 2), video(4, null)],
    watchEvents: [
      watch(1, '2024-03-12T19:00:00.000Z'),
      watch(1, '2025-06-01T08:00:00.000Z'),
      watch(2, '2025-06-02T21:30:00.000Z'),
      watch(3, '2025-06-03'),
      watch(4, '2024-12-31T12:00:00.000Z'),
    ],
    progressObservations: [
      observation(1, '2025-06-01T09:00:00.000Z', 50),
      observation(3, '2025-06-03T20:00:00.000Z', 30),
    ],
    removalTokens: [{ videoId: videoId(1), token: SECRET_TOKEN, capturedAt: STAMP }],
  };
}
