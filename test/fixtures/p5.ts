/**
 * Synthetic histories built watch by watch, for the badges and the figures of the relationship (P5; D-24, D-25:
 * invented ids and names). Backup of 2026-12-07 (fixtures/dataset.ts): the history ends that day. Exact watches
 * are given in UTC; by default the watches of a day follow each other from 06:00 UTC, each one starting a minute
 * after the end of the previous one (one session), so that they stay on the same local day.
 */
import type { Dataset } from '../../src/core/dataset.ts';
import { dayString } from '../../src/core/query/days.ts';
import { dayNumOf } from '../../src/core/time.ts';
import { channel, observation, type Row, video, watch } from './backup.ts';
import { datasetFrom } from './dataset.ts';

/** The day `days` days after `day` (YYYY-MM-DD). */
export const addDays = (day: string, days: number) => dayString(dayNumOf(day) + days);

export type VideoOptions = {
  /** Day of publication (YYYY-MM-DD), null: unknown; default 2020-01-15. */
  publishedAt?: string | null;
  durationS?: number;
};

export type WatchOptions = {
  /** Opening 'HH:MM' (UTC), or 'day': a day event of the history sync (no hour). Default: after the last one. */
  at?: string;
  /** The bar read that day (null: YouTube showed none); default: no reading. */
  bar?: number | null;
};

export class History {
  private readonly channelNs = new Set<number>();
  private readonly videos: Row[] = [];
  private readonly watches: Row[] = [];
  private readonly observations: Row[] = [];
  private readonly durations = new Map<number, number>();
  private readonly cursor = new Map<string, number>();
  private nextVideo = 1;

  /** A new video of channel `channelN` (null: a gone video); its number. */
  newVideo(channelN: number | null, options: VideoOptions = {}): number {
    const n = this.nextVideo++;
    const overrides: Row = {};
    if (options.publishedAt !== undefined)
      overrides.publishedAt = options.publishedAt === null ? null : `${options.publishedAt}T10:00:00.000Z`;
    if (options.durationS !== undefined) overrides.durationS = options.durationS;
    if (channelN !== null) this.channelNs.add(channelN);
    this.videos.push(video(n, channelN, overrides));
    this.durations.set(n, channelN === null ? 0 : (options.durationS ?? 600));
    return n;
  }

  /** Watches video `n` on `day`. */
  watch(n: number, day: string, options: WatchOptions = {}): this {
    if (options.at === 'day') this.watches.push(watch(n, day));
    else {
      const ms =
        options.at === undefined
          ? (this.cursor.get(day) ?? Date.parse(`${day}T06:00:00.000Z`))
          : Date.parse(`${day}T${options.at}:00.000Z`);
      this.watches.push(watch(n, new Date(ms).toISOString()));
      this.cursor.set(day, ms + ((this.durations.get(n) ?? 0) + 60) * 1000);
    }
    if (options.bar !== undefined)
      this.observations.push(observation(n, `${day}T20:00:00.000Z`, options.bar));
    return this;
  }

  /** `count` new videos of channel `channelN`, each watched once on `day` (the first at `options.at`). */
  watchNew(
    channelN: number | null,
    day: string,
    count = 1,
    options: VideoOptions & WatchOptions = {},
  ): number[] {
    const numbers: number[] = [];
    for (let index = 0; index < count; index++) {
      const n = this.newVideo(channelN, options);
      const at = index === 0 || options.at === 'day' ? options.at : undefined;
      this.watch(n, day, { ...options, at });
      numbers.push(n);
    }
    return numbers;
  }

  dataset(): Dataset {
    return datasetFrom({
      channels: [...this.channelNs].sort((a, b) => a - b).map((n) => channel(n)),
      videos: this.videos,
      watchEvents: this.watches,
      progressObservations: this.observations,
    });
  }
}
