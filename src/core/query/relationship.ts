/**
 * Figures of "Ma relation avec les chaînes" (docs/05-CATALOGUE.md §6, P5; D-66 to D-71). Two families:
 *
 * - facts of the relationship (the story of a channel, the wall of the crushes, loyal or passing, the lifespan):
 *   judged on every viewing of the dataset like the badges (D-66); the selection only decides which channels are
 *   shown, and the figure says so;
 * - figures of the selection (eras, old and new loves, how I discover): they follow every filter, the period
 *   included (D-50), with the discovery of a channel taken from the whole dataset (D-61).
 *
 * Pure; day numbers and the precomputed columns only (D-19). Viewings are in the dataset's order (D-37).
 */
import { type BadgeId, badgeBit, badgesOf, type ChannelBadges, type ChannelFacts } from './badges.ts';
import type { ClassRange } from './classes.ts';
import { civilOfDayNum, type DayRange, dayNumOfCivil } from './days.ts';
import { sessionLinks } from './hours.ts';
import { type ChannelRow, channelRows } from './lists.ts';
import type { PreparedDataset } from './prepare.ts';
import { type ChannelMetric, compareChannels, metricValue, topBy } from './rank.ts';

// ---------------------------------------------------------------------------------------------- the crushes

/** Days of the curve of a crush, the day of the discovery included. */
export const CRUSH_CURVE_DAYS = 60;

export type CrushEntry = {
  facts: ChannelFacts;
  /** Distinct videos watched from the discovery to each of the CRUSH_CURVE_DAYS days, cumulated. */
  curve: Int32Array;
};

/**
 * The wall of the crushes: the channels of `rows` (a selection) with ⚡ whose discovery falls within `range` (the
 * days of the period), by day of discovery (then the common rule by videos); each with its curve of the first
 * 60 days, over every viewing like the badge (D-66).
 */
export function crushWall(
  prepared: PreparedDataset,
  badges: ChannelBadges,
  rows: readonly ChannelRow[],
  range: DayRange | null,
): CrushEntry[] {
  if (range === null) return [];
  const bit = badgeBit('crush');
  const byVideos = compareChannels('videos');
  const entries: CrushEntry[] = [];
  for (const row of rows) {
    if (((badges.mask[row.channel] ?? 0) & bit) === 0) continue;
    const facts = badges.facts[row.channel];
    if (facts == null || facts.discovery < range.from || facts.discovery > range.to) continue;
    entries.push({ facts, curve: crushCurve(prepared, badges, row.channel) });
  }
  return entries.sort((a, b) => a.facts.discovery - b.facts.discovery || byVideos(a.facts.row, b.facts.row));
}

/** Distinct videos of a channel watched from its discovery to each of its first CRUSH_CURVE_DAYS days. */
export function crushCurve(prepared: PreparedDataset, badges: ChannelBadges, channel: number): Int32Array {
  const curve = new Int32Array(CRUSH_CURVE_DAYS);
  const facts = badges.facts[channel];
  if (facts == null) return curve;
  const { start, viewings } = badges.byChannel;
  const seen = new Set<number>();
  for (let position = start[channel] as number; position < (start[channel + 1] as number); position++) {
    const index = viewings[position] as number;
    const offset = (prepared.dayNum[index] as number) - facts.discovery;
    if (offset >= CRUSH_CURVE_DAYS) break;
    const video = prepared.video[index] as number;
    if (seen.has(video)) continue;
    seen.add(video);
    curve[offset] = (curve[offset] as number) + 1;
  }
  for (let day = 1; day < CRUSH_CURVE_DAYS; day++)
    curve[day] = (curve[day] as number) + (curve[day - 1] as number);
  return curve;
}

// ---------------------------------------------------------------------------------------- the story of a channel

export type StoryMonths = {
  /** First month (year × 12 + month − 1): the month of the discovery. */
  first: number;
  /** Viewings and watched time of each month, from the discovery to the month of the backup. */
  viewings: number[];
  watchedS: number[];
};

/** The whole relationship with a channel month by month, every viewing (D-70), up to the backup's month. */
export function storyMonths(
  prepared: PreparedDataset,
  badges: ChannelBadges,
  watched: Float64Array,
  channel: number,
): StoryMonths | null {
  const facts = badges.facts[channel];
  if (facts == null) return null;
  const civil = civilOfDayNum(facts.discovery);
  const first = civil.year * 12 + civil.month - 1;
  const end = civilOfDayNum(Math.max(badges.endDay, facts.last));
  const length = end.year * 12 + end.month - 1 - first + 1;
  const viewings = new Array<number>(length).fill(0);
  const watchedS = new Array<number>(length).fill(0);
  const { start, viewings: list } = badges.byChannel;
  for (let position = start[channel] as number; position < (start[channel + 1] as number); position++) {
    const index = list[position] as number;
    const month = (prepared.year[index] as number) * 12 + (prepared.month[index] as number) - 1 - first;
    viewings[month] = (viewings[month] as number) + 1;
    watchedS[month] = (watchedS[month] as number) + (watched[index] as number);
  }
  return { first, viewings, watchedS };
}

export type ChannelStory = {
  facts: ChannelFacts;
  badges: BadgeId[];
  /** ❤: its rank among the first channels (0 outside), the years where it was the first. */
  heartRank: number;
  heartYears: number[];
  /** How it was discovered, over every viewing (null: no path computed). */
  path: { kind: PathKind; from: number } | null;
  /** Its relationship goes on: a viewing less than `neglectedDays` days before the backup. */
  ongoing: boolean;
};

/** What the story of a channel tells: its whole relationship (D-70), the same facts as its badges. */
export function channelStory(
  badges: ChannelBadges,
  channel: number,
  paths: DiscoveryPaths | null,
): ChannelStory | null {
  const facts = badges.facts[channel];
  if (facts == null) return null;
  const kind = paths === null ? -1 : (paths.kind[channel] as number);
  return {
    facts,
    badges: badgesOf(badges, channel),
    heartRank: badges.heartRank[channel] as number,
    heartYears: badges.heartYears.get(channel) ?? [],
    path:
      paths === null || kind < 0
        ? null
        : { kind: PATH_KINDS[kind] as PathKind, from: paths.from[channel] as number },
    ongoing: badges.endDay - facts.last < badges.settings.neglectedDays,
  };
}

// -------------------------------------------------------------------------------------- loyal or passing

/**
 * Loyal or passing: the channels of `rows` (a selection) with at least `minVideos` videos over the whole
 * relationship, by the years they were watched and their viewings, over every viewing (D-66); `hidden`: the
 * channels of the selection left out by `minVideos`.
 */
export function fidelity(
  badges: ChannelBadges,
  rows: readonly ChannelRow[],
  minVideos = 2,
): { points: ChannelFacts[]; hidden: number } {
  const points: ChannelFacts[] = [];
  let hidden = 0;
  for (const row of rows) {
    const facts = badges.facts[row.channel];
    if (facts == null) continue;
    if (facts.row.videos < minVideos) hidden++;
    else points.push(facts);
  }
  return { points, hidden };
}

// ------------------------------------------------------------------------------------------------ lifespans

/** Lifespan of a relationship, in days from the discovery to the last viewing, bounds included. */
export const LIFESPAN_CLASSES: readonly ClassRange[] = [
  { min: 0, max: 0 },
  { min: 1, max: 6 },
  { min: 7, max: 29 },
  { min: 30, max: 89 },
  { min: 90, max: 364 },
  { min: 365, max: 729 },
  { min: 730, max: 1825 },
  { min: 1826, max: null },
];

export const lifespanOf = (facts: ChannelFacts) => facts.last - facts.discovery;

export type Lifespans = {
  /** Channels of the selection, and per class how many. */
  channels: number;
  classes: number[];
  /** Median lifespan in days of every channel, and of those with at least 2 videos (and how many). */
  median: number | null;
  medianTwo: number | null;
  two: number;
  /** Relationships still going on at the backup (a viewing less than `neglectedDays` days before it). */
  ongoing: number;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 === 1
    ? (sorted[middle] as number)
    : ((sorted[middle - 1] as number) + (sorted[middle] as number)) / 2;
}

/** The lifespans of the relationships with the channels of `rows` (a selection), over every viewing (D-66). */
export function lifespans(badges: ChannelBadges, rows: readonly ChannelRow[]): Lifespans {
  const classes = new Array<number>(LIFESPAN_CLASSES.length).fill(0);
  const all: number[] = [];
  const two: number[] = [];
  let ongoing = 0;
  for (const row of rows) {
    const facts = badges.facts[row.channel];
    if (facts == null) continue;
    const span = lifespanOf(facts);
    all.push(span);
    if (facts.row.videos >= 2) two.push(span);
    if (badges.endDay - facts.last < badges.settings.neglectedDays) ongoing++;
    const position = LIFESPAN_CLASSES.findIndex(
      (range) => span >= (range.min as number) && (range.max === null || span <= range.max),
    );
    classes[position] = (classes[position] as number) + 1;
  }
  return {
    channels: all.length,
    classes,
    median: median(all),
    medianTwo: median(two),
    two: two.length,
    ongoing,
  };
}

// ----------------------------------------------------------------------------------------------------- eras

/** A channel is co-dominant of a quarter when its value reaches this share of the first one's. */
export const ERA_CODOMINANT = 0.8;
/** At most this many channels per quarter: the first and its co-dominants. */
export const ERA_MAX = 3;

export type EraQuarter = {
  year: number;
  /** 1–4. */
  quarter: number;
  /** Its days within the period. */
  range: DayRange;
  /** Total of the metric over the quarter (watched seconds, or distinct videos summed by channel). */
  total: number;
  /** The first channel and its co-dominants, by the common rule (D-63); empty without viewing. */
  top: ChannelRow[];
};

export type Era = { channel: number; first: number; last: number };

/**
 * Eras (D-71): the first channel of each quarter of the period by `metric` (D-63), with the channels whose value
 * reaches 80 % of its own (at most three); consecutive quarters with the same first channel make one era.
 */
export function eras(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  metric: ChannelMetric,
  range: DayRange | null,
): { quarters: EraQuarter[]; eras: Era[] } {
  if (range === null) return { quarters: [], eras: [] };
  const start = civilOfDayNum(range.from);
  const end = civilOfDayNum(range.to);
  const firstKey = start.year * 4 + Math.floor((start.month - 1) / 3);
  const lastKey = end.year * 4 + Math.floor((end.month - 1) / 3);
  const runs: number[][] = Array.from({ length: lastKey - firstKey + 1 }, () => []);
  for (const index of indices) {
    const key =
      (prepared.year[index] as number) * 4 + Math.floor(((prepared.month[index] as number) - 1) / 3);
    runs[key - firstKey]?.push(index);
  }
  const compare = compareChannels(metric);
  const quarters = runs.map((run, offset): EraQuarter => {
    const key = firstKey + offset;
    const year = Math.floor(key / 4);
    const quarter = (key % 4) + 1;
    const whole = {
      from: dayNumOfCivil(year, quarter * 3 - 2, 1),
      to: dayNumOfCivil(year, quarter * 3 + 1, 1) - 1,
    };
    const rows = channelRows(prepared, Uint32Array.from(run), watched);
    let total = 0;
    for (const row of rows) total += metricValue(row, metric);
    const best = topBy(
      rows.filter((row) => metricValue(row, metric) > 0),
      compare,
      ERA_MAX,
      (row) => metricValue(row, metric),
    ).rows;
    const firstValue = best[0] === undefined ? 0 : metricValue(best[0], metric);
    return {
      year,
      quarter,
      range: { from: Math.max(whole.from, range.from), to: Math.min(whole.to, range.to) },
      total,
      top: best.filter((row) => metricValue(row, metric) >= ERA_CODOMINANT * firstValue),
    };
  });
  const result: Era[] = [];
  quarters.forEach((quarter, position) => {
    const first = quarter.top[0];
    const previous = result.at(-1);
    if (first === undefined) return;
    if (previous !== undefined && previous.channel === first.channel && previous.last === position - 1)
      previous.last = position;
    else result.push({ channel: first.channel, first: position, last: position });
  });
  return { quarters, eras: result };
}

// ---------------------------------------------------------------------------------------- old and new loves

export type Loves = {
  /** Years of the period. */
  years: number[];
  /** Years of discovery met, from the oldest. */
  discoveryYears: number[];
  /** Per year of the period (row) and year of discovery (column): watched seconds and distinct videos. */
  watchedS: number[][];
  videos: number[][];
};

/**
 * Old and new loves: the watched time and the distinct videos of each year of the period, by year of discovery
 * of the channel (whole dataset, D-61). Gone videos (no channel) are left out.
 */
export function loves(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  range: DayRange | null,
): Loves {
  if (range === null) return { years: [], discoveryYears: [], watchedS: [], videos: [] };
  const firstYear = civilOfDayNum(range.from).year;
  const lastYear = civilOfDayNum(range.to).year;
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, offset) => firstYear + offset);
  const channelYear = new Int32Array(prepared.dataset.channels.length);
  let oldest = Number.POSITIVE_INFINITY;
  let newest = Number.NEGATIVE_INFINITY;
  prepared.channelDiscovery.forEach((day, channel) => {
    if (day < 0) return;
    const year = civilOfDayNum(day).year;
    channelYear[channel] = year;
  });
  // Discovery years met in the selection only.
  for (const index of indices) {
    const channel = prepared.videoChannel[prepared.video[index] as number] as number;
    if (channel < 0) continue;
    const year = channelYear[channel] as number;
    if (year < oldest) oldest = year;
    if (year > newest) newest = year;
  }
  if (oldest > newest) return { years, discoveryYears: [], watchedS: [], videos: [] };
  const discoveryYears = Array.from({ length: newest - oldest + 1 }, (_, offset) => oldest + offset);
  const watchedS = years.map(() => new Array<number>(discoveryYears.length).fill(0));
  const videos = years.map(() => new Array<number>(discoveryYears.length).fill(0));
  const lastCounted = new Int32Array(prepared.dataset.videos.length).fill(-1);
  for (const index of indices) {
    const video = prepared.video[index] as number;
    const channel = prepared.videoChannel[video] as number;
    if (channel < 0) continue;
    const year = prepared.year[index] as number;
    const row = year - firstYear;
    const column = (channelYear[channel] as number) - oldest;
    const watchedRow = watchedS[row];
    const videoRow = videos[row];
    if (watchedRow === undefined || videoRow === undefined) continue;
    watchedRow[column] = (watchedRow[column] as number) + (watched[index] as number);
    // Viewings are by day: a video counts once per year.
    if (lastCounted[video] !== year) {
      lastCounted[video] = year;
      videoRow[column] = (videoRow[column] as number) + 1;
    }
  }
  return { years, discoveryYears, watchedS, videos };
}

// ---------------------------------------------------------------------------------------- how I discover

/**
 * How a channel was discovered (D-69), from its discovery viewing (its first viewing in the dataset) in the
 * sessions of a set of viewings (D-57): alone in its session; first of a session; just after a channel known
 * before the session; just after a channel itself discovered in the same session (a cascade); just after a gone
 * video; its discovery viewing has no hour; or is left out by the filters.
 */
export const PATH_KINDS = ['alone', 'start', 'known', 'cascade', 'gone', 'noHour', 'filtered'] as const;
export type PathKind = (typeof PATH_KINDS)[number];

export type DiscoveryPaths = {
  /** Per channel: index in PATH_KINDS, −1 for a channel without viewing in the set. */
  kind: Int8Array;
  /** Per channel: the channel of the viewing just before its discovery ('known' and 'cascade'), −1 otherwise. */
  from: Int32Array;
};

/** The discovery viewing of each channel: its first viewing in the dataset (−1 without any). */
export function discoveryViewings(prepared: PreparedDataset): Int32Array {
  const first = new Int32Array(prepared.dataset.channels.length).fill(-1);
  for (let index = 0; index < prepared.viewingCount; index++) {
    const channel = prepared.videoChannel[prepared.video[index] as number] as number;
    if (channel >= 0 && first[channel] === -1) first[channel] = index;
  }
  return first;
}

/**
 * How every channel of a set of viewings discovered within `range` (null: any day) was discovered, in the
 * sessions of that set; the other channels keep −1.
 */
export function discoveryPaths(
  prepared: PreparedDataset,
  indices: Uint32Array,
  watched: Float64Array,
  range: DayRange | null,
): DiscoveryPaths {
  const channels = prepared.dataset.channels.length;
  const kind = new Int8Array(channels).fill(-1);
  const from = new Int32Array(channels).fill(-1);
  const inSet = new Uint8Array(prepared.viewingCount);
  for (const index of indices) inSet[index] = 1;
  const links = sessionLinks(prepared, indices, watched);
  const discovery = discoveryViewings(prepared);
  const code = (name: PathKind) => PATH_KINDS.indexOf(name);
  for (const index of indices) {
    const channel = prepared.videoChannel[prepared.video[index] as number] as number;
    if (channel < 0 || kind[channel] !== -1) continue;
    const day = prepared.channelDiscovery[channel] as number;
    if (range !== null && (day < range.from || day > range.to)) continue;
    const first = discovery[channel] as number;
    if (inSet[first] === 0) {
      kind[channel] = code('filtered');
      continue;
    }
    if ((prepared.hour[first] as number) < 0) {
      kind[channel] = code('noHour');
      continue;
    }
    const session = links.session[first] as number;
    const previous = links.previous[first] as number;
    if (previous < 0) {
      kind[channel] = code((links.sizes[session] as number) === 1 ? 'alone' : 'start');
      continue;
    }
    const before = prepared.videoChannel[prepared.video[previous] as number] as number;
    if (before < 0) {
      kind[channel] = code('gone');
      continue;
    }
    from[channel] = before;
    const beforeFirst = discovery[before] as number;
    kind[channel] = code(links.session[beforeFirst] === session ? 'cascade' : 'known');
  }
  return { kind, from };
}

/** A discovery that counts in the ranking of the channels that led to the most: at least this many videos. */
export const PATH_MIN_VIDEOS = 5;

export type DiscoveryFigure = {
  /** Channels of the selection discovered within the days of the period. */
  discovered: number;
  /** Their discovery viewings in the selection, and those whose hour is known (coverage, D-59). */
  inSelection: number;
  withHour: number;
  /** Per kind, in the order of PATH_KINDS. */
  byKind: number[];
  /** Per year of discovery: the count of each kind. */
  byYear: { year: number; byKind: number[] }[];
  /**
   * The channels just before the discovery of channels with at least PATH_MIN_VIDEOS videos (whole history),
   * the most first (then the common rule by watched time of the whole history); with the channels they led to.
   */
  leaders: { channel: number; led: number[] }[];
};

/** How the channels of `rows` (a selection) discovered within `range` were discovered (D-69). */
export function discoveryFigure(
  paths: DiscoveryPaths,
  badges: ChannelBadges,
  rows: readonly ChannelRow[],
  range: DayRange | null,
): DiscoveryFigure {
  const byKind = new Array<number>(PATH_KINDS.length).fill(0);
  const years = new Map<number, number[]>();
  const led = new Map<number, number[]>();
  let discovered = 0;
  for (const row of rows) {
    const facts = badges.facts[row.channel];
    const kind = paths.kind[row.channel] as number;
    if (range === null || facts == null || kind < 0) continue;
    if (facts.discovery < range.from || facts.discovery > range.to) continue;
    discovered++;
    byKind[kind] = (byKind[kind] as number) + 1;
    const year = civilOfDayNum(facts.discovery).year;
    const counts = years.get(year) ?? new Array<number>(PATH_KINDS.length).fill(0);
    counts[kind] = (counts[kind] as number) + 1;
    years.set(year, counts);
    const before = paths.from[row.channel] as number;
    if (before >= 0 && facts.row.videos >= PATH_MIN_VIDEOS) {
      const list = led.get(before) ?? [];
      list.push(row.channel);
      led.set(before, list);
    }
  }
  const filtered = byKind[PATH_KINDS.indexOf('filtered')] as number;
  const noHour = byKind[PATH_KINDS.indexOf('noHour')] as number;
  const watchedOf = (channel: number) => badges.facts[channel]?.row.watchedS ?? 0;
  const leaders = [...led]
    .map(([channel, list]) => ({
      channel,
      led: list.sort((a, b) => (badges.facts[a]?.discovery ?? 0) - (badges.facts[b]?.discovery ?? 0)),
    }))
    .sort(
      (a, b) =>
        b.led.length - a.led.length || watchedOf(b.channel) - watchedOf(a.channel) || a.channel - b.channel,
    );
  return {
    discovered,
    inSelection: discovered - filtered,
    withHour: discovered - filtered - noHour,
    byKind,
    byYear: [...years].sort(([a], [b]) => a - b).map(([year, counts]) => ({ year, byKind: counts })),
    leaders,
  };
}
