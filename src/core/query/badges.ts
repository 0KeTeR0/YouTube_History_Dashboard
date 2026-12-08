/**
 * Badges of the channels (docs/05-CATALOGUE.md §6.1, P5; D-66 to D-69). A badge is a fact of the whole
 * relationship with a channel: judged on every viewing of the dataset, whatever the period and the other
 * filters, like the discovery (D-61); the filters only decide which channels are shown. 💔 is judged at the day
 * of the backup (the end of the history). ❤ by watched time follows the watched-time settings (the watched
 * array given); 🎯 and 👋 are the finished and abandoned channels of the retention (D-62, D-67).
 *
 * Computed once per dataset and settings (never per row nor per figure): the facts of every channel in one pass
 * over the viewings, then one test per badge. Pure; day numbers only (D-19). The viewings are in the dataset's
 * order (by day, then first opening: the contract of the dataset, D-37).
 */
import type { BadgeSettings, RetentionSettings } from '../settings.ts';
import { channelRowsByYear, retentionClass, topChannelByYear } from './channels.ts';
import { type ChannelRow, channelRows } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';
import { compareChannels, metricValue, topBy } from './rank.ts';

/** The 11 badges, in the order they are shown. */
export const BADGE_IDS = [
  'heart',
  'crush',
  'lasting',
  'loyal',
  'marathon',
  'comeback',
  'neglected',
  'fresh',
  'catchUp',
  'finisher',
  'skipper',
] as const;
export type BadgeId = (typeof BADGE_IDS)[number];

/** The most recent comeback of a channel (🔁). */
export type Comeback = {
  /** Day of the first viewing after the gap. */
  day: number;
  /** Days between the last viewing before the gap and that day. */
  gapDays: number;
  /** Distinct videos watched before the gap, and in the window that starts with the return. */
  before: number;
  after: number;
};

/** What the badges of a channel are judged on: its whole relationship (every viewing of the dataset). */
export type ChannelFacts = {
  /** Its row over every viewing: videos, viewings, watched time, bars, first and last day. */
  row: ChannelRow;
  /** Day of its first viewing in the dataset (D-61), and of its last one. */
  discovery: number;
  last: number;
  /** Calendar years in which it was watched. */
  years: number;
  /** Distinct videos watched in the first `windowDays` days (the day of the discovery included). */
  startVideos: number;
  /** Of these, those whose publication day is known, and those more than `catchUpAgeDays` old when watched. */
  startKnown: number;
  startOld: number;
  /** Most videos watched in one day, and the first day with that many. */
  maxDayVideos: number;
  maxDay: number;
  /** Viewings whose publication day is known, and those at most `freshDays` days after it. */
  freshKnown: number;
  fresh: number;
  /** Its most recent comeback, or null. */
  comeback: Comeback | null;
  /** Month (year × 12 + month − 1) with the most viewings (the earliest on a tie), and that number. */
  peakMonth: number;
  peakViewings: number;
};

export type ChannelBadges = {
  settings: BadgeSettings;
  retention: RetentionSettings;
  /** Day of the backup: 💔 is judged against it. */
  endDay: number;
  /** Per channel index: its facts, null for a channel without viewing. */
  facts: (ChannelFacts | null)[];
  /** Per channel index: one bit per badge, in the order of BADGE_IDS. */
  mask: Uint16Array;
  /** Per badge: how many channels have it. */
  counts: Record<BadgeId, number>;
  /** ❤: rank of a channel among the first `heartTop` (1 = first), 0 outside; years where it was the first. */
  heartRank: Int32Array;
  heartYears: Map<number, number[]>;
  /** The viewings of each channel (every viewing), for the figures of the relationship. */
  byChannel: ChannelViewings;
};

export const badgeBit = (id: BadgeId) => 1 << BADGE_IDS.indexOf(id);

/** Whether a channel has this badge. */
export function hasBadge(badges: ChannelBadges, channel: number, id: BadgeId): boolean {
  return ((badges.mask[channel] ?? 0) & badgeBit(id)) !== 0;
}

/** The badges of a channel, in the order of BADGE_IDS. */
export function badgesOf(badges: ChannelBadges, channel: number): BadgeId[] {
  const mask = badges.mask[channel] ?? 0;
  return BADGE_IDS.filter((_, position) => (mask & (1 << position)) !== 0);
}

/** Every viewing of the dataset, in order. */
export function allViewings(prepared: PreparedDataset): Uint32Array {
  const indices = new Uint32Array(prepared.viewingCount);
  for (let index = 0; index < indices.length; index++) indices[index] = index;
  return indices;
}

/** The viewings of each channel, in the dataset's order: offsets into one array (`start[c]` to `start[c + 1]`). */
export type ChannelViewings = { start: Int32Array; viewings: Uint32Array };

export function viewingsByChannel(prepared: PreparedDataset, indices: Uint32Array): ChannelViewings {
  const channels = prepared.dataset.channels.length;
  const start = new Int32Array(channels + 1);
  for (const index of indices) {
    const channel = prepared.videoChannel[prepared.video[index] as number] as number;
    if (channel >= 0) start[channel + 1] = (start[channel + 1] as number) + 1;
  }
  for (let channel = 0; channel < channels; channel++)
    start[channel + 1] = (start[channel + 1] as number) + (start[channel] as number);
  const next = start.slice(0, channels);
  const viewings = new Uint32Array(start[channels] as number);
  for (const index of indices) {
    const channel = prepared.videoChannel[prepared.video[index] as number] as number;
    if (channel < 0) continue;
    const position = next[channel] as number;
    viewings[position] = index;
    next[channel] = position + 1;
  }
  return { start, viewings };
}

/** The facts of every channel over every viewing of the dataset (the whole relationship). */
export function channelFacts(
  prepared: PreparedDataset,
  watched: Float64Array,
  settings: BadgeSettings,
): { facts: (ChannelFacts | null)[]; rows: ChannelRow[]; all: Uint32Array; byChannel: ChannelViewings } {
  const all = allViewings(prepared);
  const rows = channelRows(prepared, all, watched);
  const years = new Int32Array(prepared.dataset.channels.length);
  for (const { rows: yearRows } of channelRowsByYear(prepared, all, watched))
    for (const row of yearRows) years[row.channel] = (years[row.channel] as number) + 1;
  const byChannel = viewingsByChannel(prepared, all);
  const counted = new Uint8Array(prepared.dataset.videos.length);
  const facts: (ChannelFacts | null)[] = new Array(prepared.dataset.channels.length).fill(null);
  for (const row of rows) {
    const channel = row.channel;
    const from = byChannel.start[channel] as number;
    const to = byChannel.start[channel + 1] as number;
    const discovery = prepared.channelDiscovery[channel] as number;
    const windowEnd = discovery + settings.windowDays;
    let startVideos = 0;
    let startKnown = 0;
    let startOld = 0;
    let freshKnown = 0;
    let fresh = 0;
    let maxDayVideos = 0;
    let maxDay = discovery;
    let dayVideos = 0;
    let peakMonth = -1;
    let peakViewings = 0;
    let monthViewings = 0;
    let comeback: Comeback | null = null;
    let before = 0;
    let previousDay = Number.NaN;
    let previousMonth = -1;
    for (let position = from; position < to; position++) {
      const index = byChannel.viewings[position] as number;
      const video = prepared.video[index] as number;
      const day = prepared.dayNum[index] as number;
      const published = prepared.videoPublished[video] as number;
      // A viewing is one video × one day: the viewings of a day are its videos (D-16).
      dayVideos = day === previousDay ? dayVideos + 1 : 1;
      if (dayVideos > maxDayVideos) {
        maxDayVideos = dayVideos;
        maxDay = day;
      }
      const month = (prepared.year[index] as number) * 12 + (prepared.month[index] as number) - 1;
      monthViewings = month === previousMonth ? monthViewings + 1 : 1;
      if (monthViewings > peakViewings) {
        peakViewings = monthViewings;
        peakMonth = month;
      }
      if (!Number.isNaN(published)) {
        freshKnown++;
        if (day - published <= settings.freshDays) fresh++;
      }
      if (day < windowEnd && (counted[video] as number) === 0) {
        // The first viewing of a video in the start decides its age (dataset order).
        counted[video] = 1;
        startVideos++;
        if (!Number.isNaN(published)) {
          startKnown++;
          if (day - published > settings.catchUpAgeDays) startOld++;
        }
      }
      if (
        !Number.isNaN(previousDay) &&
        day - previousDay >= settings.comebackGapDays &&
        before >= settings.comebackBefore
      ) {
        const after = videosWithin(prepared, byChannel.viewings, position, to, day + settings.windowDays);
        if (after >= settings.comebackVideos) comeback = { day, gapDays: day - previousDay, before, after };
      }
      // Distinct videos so far: a second mark (2) on the videos already counted.
      if ((counted[video] as number) < 2) {
        counted[video] = 2;
        before++;
      }
      previousDay = day;
      previousMonth = month;
    }
    facts[channel] = {
      row,
      discovery,
      last: row.lastDayNum,
      years: years[channel] as number,
      startVideos,
      startKnown,
      startOld,
      maxDayVideos,
      maxDay,
      freshKnown,
      fresh,
      comeback,
      peakMonth,
      peakViewings,
    };
  }
  return { facts, rows, all, byChannel };
}

/** Distinct videos of the viewings `from` (included) to `to` (excluded) whose day is before `end`. */
function videosWithin(
  prepared: PreparedDataset,
  viewings: Uint32Array,
  from: number,
  to: number,
  end: number,
): number {
  const seen = new Set<number>();
  for (let position = from; position < to; position++) {
    const index = viewings[position] as number;
    if ((prepared.dayNum[index] as number) >= end) break;
    seen.add(prepared.video[index] as number);
  }
  return seen.size;
}

/** Whether the start of a channel makes a ⚡ (videos and share). */
export function isCrush(facts: ChannelFacts, settings: BadgeSettings): boolean {
  return (
    facts.startVideos >= settings.crushVideos &&
    facts.startVideos * 100 >= settings.crushShare * facts.row.videos
  );
}

/**
 * The badges of every channel (D-66 to D-69): its whole relationship, judged against the backup's day; ❤ ranks
 * by the common rule (D-63) among every channel and each year; 🎯 and 👋 are the retention's classes (D-67).
 */
export function channelBadges(
  prepared: PreparedDataset,
  watched: Float64Array,
  settings: BadgeSettings,
  retention: RetentionSettings,
): ChannelBadges {
  const { facts, rows, all, byChannel } = channelFacts(prepared, watched, settings);
  const endDay = prepared.history?.to ?? 0;
  const channels = prepared.dataset.channels.length;
  const mask = new Uint16Array(channels);
  const heartRank = new Int32Array(channels);
  const heartYears = new Map<number, number[]>();
  const metric = settings.heartMetric;
  const ranked = rows.filter((row) => metricValue(row, metric) > 0);
  topBy(ranked, compareChannels(metric), settings.heartTop, (row) => metricValue(row, metric)).rows.forEach(
    (row, position) => {
      heartRank[row.channel] = position + 1;
    },
  );
  for (const top of topChannelByYear(channelRowsByYear(prepared, all, watched))) {
    const first = metric === 'watched' ? top.byWatched : top.byVideos;
    if (first === null) continue;
    const list = heartYears.get(first.channel) ?? [];
    list.push(top.year);
    heartYears.set(first.channel, list);
  }
  const set = (channel: number, id: BadgeId) => {
    mask[channel] = (mask[channel] as number) | badgeBit(id);
  };
  for (const fact of facts) {
    if (fact === null) continue;
    const channel = fact.row.channel;
    const videos = fact.row.videos;
    if ((heartRank[channel] as number) > 0 || heartYears.has(channel)) set(channel, 'heart');
    const crush = isCrush(fact, settings);
    if (crush) set(channel, 'crush');
    if (fact.startVideos >= settings.crushVideos && fact.years >= settings.lastingYears)
      set(channel, 'lasting');
    if (fact.years >= settings.loyalYears) set(channel, 'loyal');
    if (fact.maxDayVideos >= settings.marathonVideos) set(channel, 'marathon');
    if (fact.comeback !== null) set(channel, 'comeback');
    if (videos >= settings.neglectedVideos && endDay - fact.last >= settings.neglectedDays)
      set(channel, 'neglected');
    if (
      fact.freshKnown >= settings.freshViewings &&
      fact.fresh * 100 >= settings.freshShare * fact.freshKnown
    )
      set(channel, 'fresh');
    if (crush && fact.startKnown > 0 && fact.startOld * 100 >= settings.catchUpShare * fact.startKnown)
      set(channel, 'catchUp');
    const kept = retentionClass(fact.row, retention);
    if (kept === 'finished') set(channel, 'finisher');
    else if (kept === 'abandoned') set(channel, 'skipper');
  }
  const counts = Object.fromEntries(BADGE_IDS.map((id) => [id, 0])) as Record<BadgeId, number>;
  for (const value of mask)
    BADGE_IDS.forEach((id, position) => {
      if ((value & (1 << position)) !== 0) counts[id]++;
    });
  return { settings, retention, endDay, facts, mask, counts, heartRank, heartYears, byChannel };
}

/** Year and month (1–12) of a month number (year × 12 + month − 1). */
export const monthOf = (month: number) => ({ year: Math.floor(month / 12), month: (month % 12) + 1 });
