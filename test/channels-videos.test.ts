import { describe, expect, it } from 'vitest';
import {
  AGE_CLASSES,
  ageClass,
  applySlices,
  BAR_CLASSES,
  barClass,
  type ChannelRow,
  channelRows,
  channelRowsByYear,
  channelsWithAtLeast,
  compareChannels,
  compareVideos,
  concentration,
  DURATION_CLASSES,
  dayString,
  discoveries,
  distribution,
  durationClass,
  extremes,
  followedLongest,
  keyFigures,
  medianOf,
  mostWatchedAgain,
  periodRange,
  prepareDataset,
  retention,
  retentionClass,
  type Selection,
  type Slice,
  select,
  topBy,
  topChannelByYear,
  topWithTies,
  type VideoRow,
  videoRows,
  yearRuns,
} from '../src/core/query/index.ts';
import {
  DEFAULT_FILTERS,
  DEFAULT_RETENTION,
  DEFAULT_WATCH_TIME,
  type Filters,
  type WatchTimeSettings,
} from '../src/core/settings.ts';
import { dayNumOf } from '../src/core/time.ts';
import { channelId, videoId } from './fixtures/backup.ts';
import { p4Dataset } from './fixtures/p4.ts';

/** The figures of the channels and videos pages (P4) on the dataset of fixtures/p4.ts. */
const dataset = p4Dataset();
const prepared = prepareDataset(dataset);
const TODAY = '2026-12-07';
const sel = (filters: Partial<Filters> = {}, watchTime: Partial<WatchTimeSettings> = {}): Selection =>
  select(prepared, { ...DEFAULT_WATCH_TIME, ...watchTime }, { ...DEFAULT_FILTERS, ...filters }, TODAY);
const all = sel();
const rowsOf = (selection: Selection) => channelRows(prepared, selection.indices, selection.watched);
const channelIndex = (n: number) => prepared.channelIndexById.get(channelId(n)) as number;
const videoIndex = (n: number) => prepared.videoIndexById.get(videoId(n)) as number;
const year = (y: number): Partial<Filters> => ({ period: { kind: 'year', year: y } });
const channelsOf = (rows: readonly { channel: number }[]) => rows.map((row) => row.channel);

describe('prepared columns of P4', () => {
  it('gives each channel its discovery, the first day it was watched in the whole dataset (D-61)', () => {
    expect(prepared.channelDiscovery[channelIndex(1)]).toBe(dayNumOf('2022-05-10'));
    expect(prepared.channelDiscovery[channelIndex(3)]).toBe(dayNumOf('2024-01-10'));
    expect(prepared.channelDiscovery[channelIndex(4)]).toBe(dayNumOf('2021-12-31'));
  });

  it('gives each video its day of publication, NaN when unknown', () => {
    expect(prepared.videoPublished[videoIndex(6)]).toBe(dayNumOf('2023-03-05'));
    expect(prepared.videoPublished[videoIndex(8)]).toBeNaN();
  });
});

describe('the common rule of ties (D-63)', () => {
  const row = (channel: number, videos: number, watchedS: number, firstDayNum: number): ChannelRow => ({
    channel,
    videos,
    viewings: videos,
    watchedS,
    barSum: 0,
    bars: 0,
    firstDayNum,
    lastDayNum: firstDayNum,
    firstVideo: 0,
    lastVideo: 0,
  });

  it('ranks channels by the measure, then the other measure, then the earliest first view, then the index', () => {
    const rows = [
      row(0, 5, 100, 10),
      row(1, 5, 200, 30),
      row(2, 5, 200, 20),
      row(3, 9, 10, 40),
      row(4, 5, 200, 20),
    ];
    expect(channelsOf([...rows].sort(compareChannels('videos')))).toEqual([3, 2, 4, 1, 0]);
    expect(channelsOf([...rows].sort(compareChannels('watched')))).toEqual([2, 4, 1, 0, 3]);
  });

  it('ranks videos by viewings, then watched time, then the earliest first view', () => {
    const video = (n: number, viewings: number, watchedS: number, firstDayNum: number): VideoRow => ({
      video: n,
      viewings,
      watchedS,
      firstDayNum,
      lastDayNum: firstDayNum,
      bar: null,
    });
    const rows = [video(0, 2, 60, 5), video(1, 3, 10, 9), video(2, 2, 90, 7), video(3, 2, 90, 6)];
    expect([...rows].sort(compareVideos('viewings')).map((entry) => entry.video)).toEqual([1, 3, 2, 0]);
  });

  it('selects the first rows in one pass like a full sort would, ties counted alike', () => {
    // A small deterministic generator: many equal values, so that the cut often falls inside a tie.
    let seed = 7;
    const next = () => {
      seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
      return seed;
    };
    for (let round = 0; round < 50; round++) {
      const values = Array.from({ length: 40 }, (_, index) => ({ index, value: next() % 6 }));
      const compare = (a: (typeof values)[number], b: (typeof values)[number]) =>
        b.value - a.value || a.index - b.index;
      for (const count of [0, 1, 3, 10, 40, 50]) {
        const expected = topWithTies([...values].sort(compare), count, (row) => row.value);
        expect(topBy(values, compare, count, (row) => row.value)).toEqual(expected);
      }
    }
  });

  it('says how many rows after the cut share the value of the last one kept', () => {
    expect(topWithTies([9, 7, 5, 5, 5, 3], 3, (value) => value)).toEqual({ rows: [9, 7, 5], tiedOut: 2 });
    expect(topWithTies([9, 7, 5, 4], 3, (value) => value).tiedOut).toBe(0);
    expect(topWithTies([9], 3, (value) => value)).toEqual({ rows: [9], tiedOut: 0 });
  });
});

describe('channels (catalogue §5)', () => {
  const rows = rowsOf(all);

  it('counts the channels with at least n videos', () => {
    expect(channelsWithAtLeast(rows, [1, 2, 3, 4])).toEqual([
      { n: 1, channels: 4 },
      { n: 2, channels: 3 },
      { n: 3, channels: 2 },
      { n: 4, channels: 0 },
    ]);
  });

  it('cuts the viewings into years, as runs or grouped when out of order', () => {
    expect(yearRuns(prepared, all.indices).map((run) => [run.year, run.indices.length])).toEqual([
      [2021, 1],
      [2022, 4],
      [2023, 4],
      [2024, 4],
    ]);
    const reversed = Uint32Array.from([...all.indices].reverse());
    expect(yearRuns(prepared, reversed).map((run) => [run.year, run.indices.length])).toEqual([
      [2021, 1],
      [2022, 4],
      [2023, 4],
      [2024, 4],
    ]);
    expect(yearRuns(prepared, new Uint32Array(0))).toEqual([]);
  });

  it('gives the most watched channel of each year, by watched time and by videos', () => {
    const tops = topChannelByYear(channelRowsByYear(prepared, all.indices, all.watched));
    const ids = tops.map((top) => [top.year, top.byWatched?.channel, top.byVideos?.channel]);
    expect(ids).toEqual([
      [2021, channelIndex(4), channelIndex(4)],
      // 2022: channel 2 by watched time (20 min), channel 1 by videos (2).
      [2022, channelIndex(2), channelIndex(1)],
      [2023, channelIndex(1), channelIndex(1)],
      // 2024: one video each; the watched time breaks the tie (4 h capped at 3 h).
      [2024, channelIndex(2), channelIndex(2)],
    ]);
  });

  it('counts the discoveries of the period by year, on the days of the period (D-50, D-61)', () => {
    const found = discoveries(prepared, rows, periodRange(prepared, { kind: 'all' }, TODAY));
    expect(found?.total).toBe(4);
    expect(found?.byYear.map((entry) => [entry.year, entry.channels])).toEqual([
      [2021, 1],
      [2022, 2],
      [2023, 0],
      [2024, 1],
      [2025, 0],
      [2026, 0],
    ]);
    // The first and the last years are cut by the history.
    expect(found?.byYear[0]?.range).toEqual({ from: dayNumOf('2021-12-31'), to: dayNumOf('2021-12-31') });
    expect(found?.byYear.at(-1)?.range.to).toBe(dayNumOf('2026-12-07'));
    const days = dayNumOf('2026-12-07') - dayNumOf('2021-12-31') + 1;
    expect(found?.perYear).toBeCloseTo((4 / days) * 365.25, 9);
  });

  it('counts with a period only the channels discovered in it', () => {
    const in2023 = sel(year(2023));
    expect(
      discoveries(
        prepared,
        rowsOf(in2023),
        periodRange(prepared, year(2023).period as Filters['period'], TODAY),
      )?.total,
    ).toBe(0);
    const in2024 = sel(year(2024));
    expect(
      discoveries(
        prepared,
        rowsOf(in2024),
        periodRange(prepared, year(2024).period as Filters['period'], TODAY),
      )?.total,
    ).toBe(1);
  });

  it('keeps the discovery of the whole history whatever the other filters', () => {
    // At least 1 min watched: the 30-s discovery of channel 4 is filtered out, but the channel stays discovered
    // on 2021-12-31 (it has a viewing kept on 2022-01-02).
    const minute = sel({ minWatchedS: 60 });
    const found = discoveries(prepared, rowsOf(minute), periodRange(prepared, { kind: 'all' }, TODAY));
    expect(found?.byYear.map((entry) => entry.channels)).toEqual([1, 2, 0, 1, 0, 0]);
    // In 2022 with that filter, channel 4 is not a discovery of 2022.
    const filters2022 = { minWatchedS: 60, ...year(2022) };
    const in2022 = discoveries(
      prepared,
      rowsOf(sel(filters2022)),
      periodRange(prepared, filters2022.period as Filters['period'], TODAY),
    );
    expect(in2022?.total).toBe(2);
  });

  it('matches the slice of discoveries: the channels counted are those of the slice', () => {
    const found = discoveries(prepared, rows, periodRange(prepared, { kind: 'all' }, TODAY));
    for (const entry of found?.byYear ?? []) {
      const slice: Slice = {
        kind: 'discovered',
        from: dayString(entry.range.from),
        to: dayString(entry.range.to),
      };
      const subset = applySlices(prepared, all.indices, [slice]);
      expect(keyFigures(prepared, subset, all.watched).channels).toBe(entry.channels);
    }
  });

  it('follows the longest from the discovery to the last view of the period (D-61)', () => {
    const longest = followedLongest(prepared, rows, 10);
    expect(longest.rows.map((entry) => entry.row.channel)).toEqual([
      channelIndex(1),
      channelIndex(2),
      channelIndex(4),
      channelIndex(3),
    ]);
    expect(longest.rows[0]?.spanDays).toBe(dayNumOf('2024-02-02') - dayNumOf('2022-05-10'));
    // In 2024, channel 1 was seen once, yet it is followed since 2022.
    const in2024 = followedLongest(prepared, rowsOf(sel(year(2024))), 10);
    expect(in2024.rows[0]?.row.channel).toBe(channelIndex(1));
    expect(in2024.rows[0]?.spanDays).toBe(dayNumOf('2024-02-02') - dayNumOf('2022-05-10'));
    expect(followedLongest(prepared, rows, 3)).toMatchObject({ tiedOut: 0 });
  });
});

describe('retention (D-42, D-62)', () => {
  const rows = rowsOf(all);
  const settings = { finishedMin: 90, abandonedMax: 35, minBars: 2 };

  it('compares the completion, rounded to the percent, to the thresholds, from the minimal number of bars', () => {
    const kept = retention(rows, settings);
    // Channel 1: bars 90 and 89, mean 89.5, shown 90 %: finished. Channel 2: 20 and 30, 25 %: abandoned.
    expect(kept.finished.map((entry) => entry.row.channel)).toEqual([channelIndex(1)]);
    expect(kept.finished[0]?.completion).toBe(89.5);
    expect(kept.abandoned.map((entry) => entry.row.channel)).toEqual([channelIndex(2)]);
    expect(kept.qualified).toBe(2);
    expect(kept.withBar).toBe(3);
    // Every bar of the channels (the gone video has no channel): 90, 89, 20, 30, 60.
    expect(kept.bars).toBe(5);
    expect(kept.mean).toBeCloseTo(289 / 5, 9);
  });

  it('leaves out the channels with too few bars', () => {
    expect(retention(rows, DEFAULT_RETENTION)).toMatchObject({ qualified: 0, finished: [], abandoned: [] });
    const row3 = rows.find((row) => row.channel === channelIndex(3)) as ChannelRow;
    expect(retentionClass(row3, settings)).toBe('few');
    expect(retentionClass(row3, { ...settings, minBars: 1, finishedMin: 61 })).toBe('between');
  });

  it('counts the bars of the viewings, not the "without bar" setting (D-42)', () => {
    const none = rowsOf(sel({}, { method: 'bar', noBar: 'none' }));
    expect(retention(none, settings).bars).toBe(5);
  });

  it('follows the period: in 2024, channel 1 has a single bar', () => {
    const kept = retention(rowsOf(sel(year(2024))), settings);
    expect(kept.qualified).toBe(0);
    expect(kept.bars).toBe(2);
  });
});

describe('concentration', () => {
  it('gives the share of the watched time of the first channels, over the period and by year', () => {
    const rows = rowsOf(all);
    const shares = concentration(rows, channelRowsByYear(prepared, all.indices, all.watched), 1);
    // Channel 2: 20 min + 3 h (capped) + 10 min = 12 600 s, of 16 560 s.
    expect(shares.total.share).toBeCloseTo(12_600 / 16_560, 9);
    expect(shares.byYear.map((entry) => entry.year)).toEqual([2021, 2022, 2023, 2024]);
    expect(shares.byYear[0]?.share).toBe(1);
    expect(shares.byYear[1]?.share).toBeCloseTo(1200 / 2430, 9);
  });
});

describe('classes (D-64)', () => {
  it('puts a duration in its class, the upper bound included', () => {
    expect([0, 60, 61, 240, 600, 3600, 10_800, 10_801].map(durationClass)).toEqual([0, 0, 1, 1, 2, 6, 7, 8]);
    expect(DURATION_CLASSES).toHaveLength(9);
  });

  it('puts an age in its class, the negative ones before the publication', () => {
    expect([-763, -1, 0, 1, 2, 3, 7, 8, 30, 31, 365, 366, 1826, 1827].map(ageClass)).toEqual([
      0, 0, 1, 2, 3, 4, 4, 5, 5, 6, 8, 9, 10, 11,
    ]);
    expect(AGE_CLASSES).toHaveLength(12);
  });

  it('puts a bar in its tenth: "10 %" means from 0 to 10 %', () => {
    expect([0, 3.5, 10, 10.5, 20, 89, 90, 99, 100].map(barClass)).toEqual([0, 0, 0, 1, 1, 8, 8, 9, 9]);
    expect(BAR_CLASSES[0]).toEqual({ min: null, max: 10 });
    expect(BAR_CLASSES[9]).toEqual({ min: 90, max: 100 });
  });
});

describe('distributions (catalogue §7)', () => {
  it('distributes the viewings by duration, the gone video unclassified', () => {
    const durations = distribution(prepared, all.indices, all.watched, 'duration');
    expect(Array.from(durations.viewings)).toEqual([2, 0, 8, 0, 1, 0, 0, 0, 1]);
    expect(durations.unclassified).toBe(1);
    expect(durations.classified).toBe(12);
    expect(durations.years).toEqual([2021, 2022, 2023, 2024]);
    // Per year, the rows add up to the total.
    const total = Array.from(durations.byYear.viewings).reduce((a, b) => a + b, 0);
    expect(total).toBe(12);
  });

  it('counts a viewing before the publication in its own class (age −2 days)', () => {
    const ages = distribution(prepared, all.indices, all.watched, 'age');
    expect(ages.viewings[0]).toBe(1);
    // Video 7, published in 2010, watched in 2024: 5 years or more.
    expect(ages.viewings[11]).toBe(1);
    const before = applySlices(prepared, all.indices, [{ kind: 'age', min: null, max: -1 }]);
    expect(Array.from(before).map((index) => prepared.video[index])).toEqual([videoIndex(6)]);
  });

  it('distributes the bars of the viewings that have one, the gone video included', () => {
    const bars = distribution(prepared, all.indices, all.watched, 'bar');
    expect(Array.from(bars.viewings)).toEqual([1, 1, 1, 0, 0, 1, 0, 0, 2, 0]);
    expect(bars.unclassified).toBe(7);
    const without = sel({ includeGone: false });
    expect(distribution(prepared, without.indices, without.watched, 'bar').viewings[0]).toBe(0);
  });

  it('matches the slices of its classes', () => {
    for (const dimension of ['duration', 'age', 'bar'] as const) {
      const counts = distribution(prepared, all.indices, all.watched, dimension);
      const classes = { duration: DURATION_CLASSES, age: AGE_CLASSES, bar: BAR_CLASSES }[dimension];
      classes.forEach((range, k) => {
        const slice = { kind: dimension, ...range } as Slice;
        expect(applySlices(prepared, all.indices, [slice]).length).toBe(counts.viewings[k]);
      });
    }
  });

  it('gives the median duration and age, the unknown ones left out', () => {
    // Durations of the 12 viewings with one: 30, 30, 300, 600 ×7, 1200, 14 400.
    expect(medianOf(prepared, all.indices, 'duration')).toBe(600);
    expect(medianOf(prepared, new Uint32Array(0), 'age')).toBeNull();
  });

  it('gives by quickselect the median a full sort gives, odd and even counts, ties included', () => {
    let seed = 7;
    const random = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (const count of [1, 2, 3, 4, 5, 10, 11, 100, 101, 1000, 1001]) {
      for (const spread of [3, 1000]) {
        // Only the columns medianOf reads: video i, of duration videoDuration[i] (NaN: unknown).
        const videoDuration = Float64Array.from({ length: count }, () =>
          random() < 0.1 ? Number.NaN : Math.floor(random() * spread),
        );
        const fake = { video: Uint32Array.from({ length: count }, (_, i) => i), videoDuration };
        const known = Array.from(videoDuration)
          .filter((value) => !Number.isNaN(value))
          .sort((a, b) => a - b);
        const middle = known.length >> 1;
        const expected =
          known.length === 0
            ? null
            : known.length % 2 === 1
              ? known[middle]
              : ((known[middle - 1] as number) + (known[middle] as number)) / 2;
        const indices = Uint32Array.from({ length: count }, (_, i) => i);
        expect(medianOf(fake as unknown as typeof prepared, indices, 'duration')).toBe(expected);
      }
    }
  });
});

describe('videos (catalogue §7)', () => {
  const rows = videoRows(prepared, all.indices, all.watched);

  it('ranks the videos watched again by their days, the videos watched once left out', () => {
    const again = mostWatchedAgain(rows, 10);
    expect(again.rows.map((row) => [row.video, row.viewings])).toEqual([
      [videoIndex(1), 3],
      [videoIndex(2), 2],
    ]);
  });

  it('finds the longest under the cap, counts those over it, the shortest and the oldest (D-65)', () => {
    const found = extremes(prepared, rows, 10_800, 1);
    expect(found.longest.rows.map((row) => row.video)).toEqual([videoIndex(4)]);
    expect(found.overCap).toBe(1);
    // Two videos of 30 s: the earliest first view (2021-12-31) first, the other left out by the cut.
    expect(found.shortest).toEqual({ rows: [rows.find((row) => row.video === videoIndex(9))], tiedOut: 1 });
    expect(found.oldest.rows.map((row) => row.video)).toEqual([videoIndex(7)]);
    // With a cap of 7 days, the 4-h video is the longest.
    expect(extremes(prepared, rows, 7 * 86_400, 1).longest.rows[0]?.video).toBe(videoIndex(5));
  });

  it('opens the videos over the cap with a slice of duration', () => {
    const over = applySlices(prepared, all.indices, [{ kind: 'duration', min: 10_800, max: null }]);
    expect(Array.from(over).map((index) => prepared.video[index])).toEqual([videoIndex(5)]);
  });
});
