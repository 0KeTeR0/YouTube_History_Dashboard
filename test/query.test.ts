import { describe, expect, it } from 'vitest';
import {
  applySlices,
  keyFigures,
  periodBounds,
  prepareDataset,
  type Selection,
  SliceSchema,
  select,
  selectionKeyFigures,
} from '../src/core/query/index.ts';
import { DEFAULT_FILTERS, DEFAULT_WATCH_TIME, type Filters, FiltersSchema } from '../src/core/settings.ts';
import { dayNumOf } from '../src/core/time.ts';
import { channel, channelId, observation, video, videoId, watch } from './fixtures/backup.ts';
import { datasetFrom } from './fixtures/dataset.ts';

/**
 * Channel 1: video 1 (10 min, watched 3 times, bar 50 % on the last), video 2 (4 h, once).
 * Channel 2: video 3 (10 min, once, day only). Video 4: gone (once).
 */
const dataset = datasetFrom({
  channels: [channel(1), channel(2)],
  videos: [video(1, 1), video(2, 1, { durationS: 4 * 3600 }), video(3, 2), video(4, null)],
  watchEvents: [
    watch(1, '2024-03-12T19:00:00.000Z'),
    watch(1, '2024-12-31T12:00:00.000Z'),
    watch(1, '2025-06-01T08:00:00.000Z'),
    watch(2, '2025-06-02T21:30:00.000Z'),
    watch(3, '2025-06-03'),
    watch(4, '2024-12-31T15:00:00.000Z'),
  ],
  progressObservations: [observation(1, '2025-06-01T09:00:00.000Z', 50)],
});
const prepared = prepareDataset(dataset);
const TODAY = '2025-06-03';

const filters = (overrides: Partial<Filters>): Filters => ({ ...DEFAULT_FILTERS, ...overrides });
const daysOf = (selection: Selection) => [...selection.indices].map((index) => dataset.viewings[index]?.day);

describe('selection by the global filters', () => {
  it('keeps every viewing with the default filters', () => {
    const selection = select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, TODAY);
    expect(selection.indices).toHaveLength(dataset.viewings.length);
    expect(DEFAULT_FILTERS).toEqual(FiltersSchema.parse({}));
    expect(DEFAULT_FILTERS).toEqual({
      period: { kind: 'all' },
      minWatchedS: 0,
      durationS: null,
      includeGone: true,
    });
  });

  it('leaves out gone videos on demand', () => {
    const selection = select(prepared, DEFAULT_WATCH_TIME, filters({ includeGone: false }), TODAY);
    expect(selection.indices).toHaveLength(5);
  });

  it('filters by period: a year, a range, the last 12 months', () => {
    const year = select(
      prepared,
      DEFAULT_WATCH_TIME,
      filters({ period: { kind: 'year', year: 2024 } }),
      TODAY,
    );
    expect(daysOf(year)).toEqual(['2024-03-12', '2024-12-31', '2024-12-31']);
    const range = select(
      prepared,
      DEFAULT_WATCH_TIME,
      filters({ period: { kind: 'range', from: '2024-12-31', to: '2025-06-01' } }),
      TODAY,
    );
    expect(daysOf(range)).toEqual(['2024-12-31', '2024-12-31', '2025-06-01']);
    const last12 = select(prepared, DEFAULT_WATCH_TIME, filters({ period: { kind: 'last12' } }), TODAY);
    expect(daysOf(last12)).toEqual(['2024-12-31', '2024-12-31', '2025-06-01', '2025-06-02', '2025-06-03']);
  });

  it('last 12 months: from the day after the same day a year earlier, to today', () => {
    expect(periodBounds({ kind: 'last12' }, '2025-06-03')).toEqual({
      from: dayNumOf('2024-06-04'),
      to: dayNumOf('2025-06-03'),
    });
    expect(periodBounds({ kind: 'last12' }, '2028-02-29')).toEqual({
      from: dayNumOf('2027-03-01'),
      to: dayNumOf('2028-02-29'),
    });
    expect(periodBounds({ kind: 'all' }, '2025-06-03')).toBeNull();
  });

  it('filters by minimal watched time, after the settings', () => {
    // Duration method: 600 s for videos 1 and 3, 3 h (capped) for video 2, 0 for the gone video.
    const long = select(prepared, DEFAULT_WATCH_TIME, filters({ minWatchedS: 601 }), TODAY);
    expect(daysOf(long)).toEqual(['2025-06-02']);
    const any = select(prepared, DEFAULT_WATCH_TIME, filters({ minWatchedS: 1 }), TODAY);
    expect(any.indices).toHaveLength(5);
    // Bar method, without bar at zero: only the viewing with a bar (300 s) and none of the others.
    const bar = select(
      prepared,
      { ...DEFAULT_WATCH_TIME, method: 'bar', noBar: 'none' },
      filters({ minWatchedS: 1 }),
      TODAY,
    );
    expect(daysOf(bar)).toEqual(['2025-06-01']);
  });

  it('filters by duration of the videos; an unknown duration fails an active bound', () => {
    const long = select(
      prepared,
      DEFAULT_WATCH_TIME,
      filters({ durationS: { min: 3600, max: null } }),
      TODAY,
    );
    expect(daysOf(long)).toEqual(['2025-06-02']);
    const short = select(
      prepared,
      DEFAULT_WATCH_TIME,
      filters({ durationS: { min: null, max: 600 } }),
      TODAY,
    );
    expect(short.indices).toHaveLength(4);
  });

  it('validates the filters', () => {
    expect(
      FiltersSchema.safeParse({ period: { kind: 'range', from: '2025-02-01', to: '2025-01-01' } }).success,
    ).toBe(false);
    expect(FiltersSchema.safeParse({ durationS: { min: 100, max: 10 } }).success).toBe(false);
  });
});

describe('watched time per viewing', () => {
  it('follows the method and the bar of each viewing (D-17)', () => {
    const watched = (settings: typeof DEFAULT_WATCH_TIME) => [
      ...select(prepared, settings, DEFAULT_FILTERS, TODAY).watched,
    ];
    // Order of the viewings: 2024-03-12 v1, 2024-12-31 v1 (13:00), 2024-12-31 gone (16:00), 2025-06-01 v1,
    // 2025-06-02 v2, 2025-06-03 v3.
    expect(watched(DEFAULT_WATCH_TIME)).toEqual([600, 600, 0, 600, 10_800, 600]);
    expect(watched({ ...DEFAULT_WATCH_TIME, method: 'bar' })).toEqual([600, 600, 0, 300, 10_800, 600]);
    expect(watched({ ...DEFAULT_WATCH_TIME, method: 'bar', noBar: 'none' })).toEqual([0, 0, 0, 300, 0, 0]);
  });
});

describe('slices', () => {
  const all = select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, TODAY);
  const sliced = (...slices: unknown[]) =>
    [
      ...applySlices(
        prepared,
        all.indices,
        slices.map((slice) => SliceSchema.parse(slice)),
      ),
    ].map((index) => dataset.viewings[index]?.day);

  it('by day, week, month, year', () => {
    expect(sliced({ kind: 'day', day: '2024-12-31' })).toEqual(['2024-12-31', '2024-12-31']);
    // The week of Monday 2 June 2025.
    expect(sliced({ kind: 'week', monday: '2025-06-02' })).toEqual(['2025-06-02', '2025-06-03']);
    expect(sliced({ kind: 'month', year: 2025, month: 6 })).toEqual([
      '2025-06-01',
      '2025-06-02',
      '2025-06-03',
    ]);
    expect(sliced({ kind: 'year', year: 2024 })).toHaveLength(3);
  });

  it('by range of days, both bounds included (D-51)', () => {
    expect(sliced({ kind: 'days', from: '2024-12-31', to: '2025-06-02' })).toEqual([
      '2024-12-31',
      '2024-12-31',
      '2025-06-01',
      '2025-06-02',
    ]);
    expect(sliced({ kind: 'days', from: '2025-06-03', to: '2025-06-03' })).toEqual(['2025-06-03']);
    expect(sliced({ kind: 'days', from: '2025-01-01', to: '2025-05-31' })).toEqual([]);
  });

  it('by channel and video, by YouTube id; an unknown id selects nothing', () => {
    expect(sliced({ kind: 'channel', channelId: channelId(1) })).toHaveLength(4);
    expect(sliced({ kind: 'video', videoId: videoId(1) })).toEqual([
      '2024-03-12',
      '2024-12-31',
      '2025-06-01',
    ]);
    expect(sliced({ kind: 'channel', channelId: channelId(9) })).toEqual([]);
    expect(sliced({ kind: 'video', videoId: videoId(9) })).toEqual([]);
  });

  it('combines slices: all must match', () => {
    expect(sliced({ kind: 'channel', channelId: channelId(1) }, { kind: 'year', year: 2025 })).toEqual([
      '2025-06-01',
      '2025-06-02',
    ]);
    expect(applySlices(prepared, all.indices, [])).toBe(all.indices);
  });

  it('refuses a malformed slice', () => {
    expect(SliceSchema.safeParse({ kind: 'day', day: '12/03/2024' }).success).toBe(false);
    expect(SliceSchema.safeParse({ kind: 'channel', channelId: 'not-a-channel' }).success).toBe(false);
    expect(SliceSchema.safeParse({ kind: 'days', from: '2024-03-12', to: '2024-03-11' }).success).toBe(false);
    expect(SliceSchema.safeParse({ kind: 'days', from: '2024-03-12' }).success).toBe(false);
  });
});

describe('key figures (catalogue §3), in total and by year', () => {
  it('counts videos, viewings, watched time, channels and the period', () => {
    const { total, byYear } = selectionKeyFigures(
      prepared,
      select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, TODAY),
    );
    expect(total).toEqual({
      videos: 4,
      viewings: 6,
      watchedS: 600 * 4 + 10_800,
      channels: 2,
      firstDay: '2024-03-12',
      lastDay: '2025-06-03',
      spanDays: dayNumOf('2025-06-03') - dayNumOf('2024-03-12') + 1,
      activeDays: 5,
    });
    expect(byYear.map((row) => row.year)).toEqual([2024, 2025]);
    expect(byYear[0]?.figures).toMatchObject({
      videos: 2,
      viewings: 3,
      watchedS: 1200,
      channels: 1,
      activeDays: 2,
    });
    expect(byYear[1]?.figures).toMatchObject({ videos: 3, viewings: 3, watchedS: 12_000, channels: 2 });
  });

  it('is empty for an empty selection', () => {
    const figures = keyFigures(prepared, new Uint32Array(0), new Float64Array(prepared.viewingCount));
    expect(figures).toEqual({
      videos: 0,
      viewings: 0,
      watchedS: 0,
      channels: 0,
      firstDay: null,
      lastDay: null,
      spanDays: 0,
      activeDays: 0,
    });
  });
});
