import { describe, expect, it } from 'vitest';
import {
  allViewings,
  applySlices,
  CRUSH_CURVE_DAYS,
  channelBadges,
  channelRows,
  crushWall,
  discoveryFigure,
  discoveryPaths,
  eras,
  fidelity,
  LIFESPAN_CLASSES,
  lifespans,
  loves,
  PATH_KINDS,
  type PathKind,
  periodRange,
  prepareDataset,
  SliceSchema,
  select,
} from '../src/core/query/index.ts';
import {
  DEFAULT_BADGES,
  DEFAULT_FILTERS,
  DEFAULT_RETENTION,
  DEFAULT_WATCH_TIME,
  type Period,
} from '../src/core/settings.ts';
import { dayNumOf } from '../src/core/time.ts';
import { html } from '../src/ui/charts/html.ts';
import {
  FIDELITY_GROUPS,
  FIDELITY_SIZES,
  type FidelityPoint,
  fidelityOption,
  fidelitySeries,
} from '../src/ui/charts/relationship-options.ts';
import { channelId, videoId } from './fixtures/backup.ts';
import { addDays, History } from './fixtures/p5.ts';

/** The figures of "Ma relation avec les chaînes" (P5, docs/05-CATALOGUE.md §6; D-69 to D-71). */
const TODAY = '2026-12-07';

function relationship(history: History, period: Period = { kind: 'all' }) {
  const dataset = history.dataset();
  const prepared = prepareDataset(dataset);
  const selection = select(prepared, DEFAULT_WATCH_TIME, { ...DEFAULT_FILTERS, period }, TODAY);
  const badges = channelBadges(prepared, selection.watched, DEFAULT_BADGES, DEFAULT_RETENTION);
  const range = periodRange(prepared, period, TODAY);
  const rows = channelRows(prepared, selection.indices, selection.watched);
  const index = (n: number) => prepared.channelIndexById.get(channelId(n)) as number;
  return { dataset, prepared, selection, badges, range, rows, index };
}

const year = (y: number): Period => ({ kind: 'year', year: y });

describe('the wall of the crushes', () => {
  const history = new History();
  // Channel 1: ⚡ discovered on 2023-03-01: 10 videos that day, 2 more two days later, one watched again, one
  // more after the 60 days of its curve.
  const [first] = history.watchNew(1, '2023-03-01', 10);
  history.watchNew(1, '2023-03-03', 2);
  history.watch(first as number, '2023-03-04');
  history.watchNew(1, addDays('2023-03-01', CRUSH_CURVE_DAYS), 1);
  // Channel 2: ⚡ discovered in 2024; channel 3: not a ⚡.
  history.watchNew(2, '2024-05-01', 10);
  history.watchNew(3, '2023-06-01', 3);

  it('shows the ⚡ discovered in the period, in order of discovery', () => {
    const all = relationship(history);
    expect(crushWall(all.prepared, all.badges, all.rows, all.range).map((e) => e.facts.row.channel)).toEqual([
      all.index(1),
      all.index(2),
    ]);
    const of2023 = relationship(history, year(2023));
    expect(
      crushWall(of2023.prepared, of2023.badges, of2023.rows, of2023.range).map((e) => e.facts.row.channel),
    ).toEqual([of2023.index(1)]);
    expect(crushWall(all.prepared, all.badges, all.rows, null)).toEqual([]);
  });

  it('draws the distinct videos cumulated over the first 60 days, the whole relationship', () => {
    const { prepared, badges, rows, index } = relationship(history, year(2023));
    const [entry] = crushWall(prepared, badges, rows, {
      from: dayNumOf('2023-01-01'),
      to: dayNumOf('2023-12-31'),
    });
    expect(entry?.facts.row.channel).toBe(index(1));
    expect(Array.from(entry?.curve.slice(0, 4) ?? [])).toEqual([10, 10, 12, 12]);
    expect(entry?.curve.length).toBe(CRUSH_CURVE_DAYS);
    expect(entry?.curve[CRUSH_CURVE_DAYS - 1]).toBe(12);
  });
});

describe('loyal or passing, and the lifespans (whole relationship, D-71)', () => {
  const history = new History();
  history.watchNew(1, '2020-03-01', 1);
  history.watchNew(2, '2021-05-01', 2);
  history.watchNew(2, '2021-05-07', 1);
  history.watchNew(3, '2022-05-01', 1);
  history.watchNew(3, '2022-05-08', 1);
  history.watchNew(4, '2019-01-01', 1);
  history.watchNew(4, addDays('2019-01-01', 1826), 1);
  // Channel 5: still going on at the backup (2026-12-07).
  history.watchNew(5, '2026-06-01', 1);
  history.watchNew(5, '2026-12-01', 1);

  it('leaves out of loyal or passing the channels with a single video', () => {
    const { badges, rows, index } = relationship(history);
    const { points, hidden } = fidelity(badges, rows);
    expect(hidden).toBe(1);
    expect(points.map((facts) => facts.row.channel).sort()).toEqual(
      [index(2), index(3), index(4), index(5)].sort(),
    );
  });

  it('counts the lifespans by class, with their medians and the relationships going on', () => {
    const { badges, rows } = relationship(history);
    const result = lifespans(badges, rows);
    expect(LIFESPAN_CLASSES).toHaveLength(8);
    expect(result.classes).toEqual([1, 1, 1, 0, 1, 0, 0, 1]);
    // Spans: 0, 6, 7, 183, 1826.
    expect(result.median).toBe(7);
    expect(result.medianTwo).toBe((7 + 183) / 2);
    expect(result.two).toBe(4);
    expect(result.ongoing).toBe(1);
  });

  it('follows the selection only for the channels shown', () => {
    const { badges, rows } = relationship(history, year(2021));
    // Only channel 2 is watched in 2021; its lifespan is that of its whole relationship.
    expect(lifespans(badges, rows).classes).toEqual([0, 1, 0, 0, 0, 0, 0, 0]);
  });
});

describe('eras (D-71)', () => {
  const history = new History();
  // 2024 Q1: channel 1 1000 s, channel 4 900 s, channel 5 850 s, channel 2 800 s, channel 3 790 s.
  history.watchNew(1, '2024-01-10', 1, { durationS: 1000 });
  history.watchNew(4, '2024-01-11', 1, { durationS: 900 });
  history.watchNew(5, '2024-01-12', 1, { durationS: 850 });
  history.watchNew(2, '2024-01-13', 1, { durationS: 800 });
  history.watchNew(3, '2024-01-14', 1, { durationS: 790 });
  // Q2: channel 1 again, alone; Q3: channel 2, with 3 short videos.
  history.watchNew(1, '2024-04-10', 1, { durationS: 600 });
  history.watchNew(2, '2024-08-01', 3, { durationS: 100 });
  history.watchNew(6, '2024-08-02', 1, { durationS: 600 });

  it('keeps the first channel of each quarter and its co-dominants, and merges the same first channel', () => {
    const { prepared, selection, index } = relationship(history);
    const range = { from: dayNumOf('2024-01-01'), to: dayNumOf('2024-08-15') };
    const result = eras(prepared, selection.indices, selection.watched, 'watched', range);
    expect(result.quarters.map((q) => [q.year, q.quarter])).toEqual([
      [2024, 1],
      [2024, 2],
      [2024, 3],
    ]);
    // At most three, at 80 % of the first at least: channel 2 is the fourth.
    expect(result.quarters[0]?.top.map((row) => row.channel)).toEqual([index(1), index(4), index(5)]);
    expect(result.quarters[0]?.total).toBe(1000 + 900 + 850 + 800 + 790);
    expect(result.quarters[2]?.range).toEqual({ from: dayNumOf('2024-07-01'), to: dayNumOf('2024-08-15') });
    // Q3: channel 6 (10 min) before channel 2 (3 videos of 100 s) by watched time.
    expect(result.eras).toEqual([
      { channel: index(1), first: 0, last: 1 },
      { channel: index(6), first: 2, last: 2 },
    ]);
  });

  it('ranks by distinct videos when asked, and gives nothing without days', () => {
    const { prepared, selection, index } = relationship(history);
    const range = { from: dayNumOf('2024-07-01'), to: dayNumOf('2024-09-30') };
    const byVideos = eras(prepared, selection.indices, selection.watched, 'videos', range);
    expect(byVideos.quarters[0]?.top.map((row) => row.channel)).toEqual([index(2)]);
    expect(byVideos.quarters[0]?.total).toBe(4);
    expect(eras(prepared, selection.indices, selection.watched, 'watched', null)).toEqual({
      quarters: [],
      eras: [],
    });
  });
});

describe('old and new loves', () => {
  it('splits each year by the year of discovery of the channels, a video once a year', () => {
    const history = new History();
    const [old] = history.watchNew(1, '2022-05-01', 1);
    history.watch(old as number, '2023-05-01');
    history.watch(old as number, '2023-06-01');
    history.watchNew(1, '2024-02-01', 1);
    history.watchNew(2, '2024-03-01', 2);
    history.watchNew(null, '2024-03-02', 1);
    const period: Period = { kind: 'range', from: '2023-01-01', to: '2024-12-31' };
    const { prepared, selection, range } = relationship(history, period);
    const result = loves(prepared, selection.indices, selection.watched, range);
    expect(result.years).toEqual([2023, 2024]);
    expect(result.discoveryYears).toEqual([2022, 2023, 2024]);
    expect(result.videos).toEqual([
      [1, 0, 0],
      [1, 0, 2],
    ]);
    expect(result.watchedS).toEqual([
      [1200, 0, 0],
      [600, 0, 1200],
    ]);
  });
});

describe('how I discover (D-69)', () => {
  const history = new History();
  // 2024-01-10, 08:00 UTC: channel 1 alone in its session.
  history.watchNew(1, '2024-01-10', 1, { at: '08:00' });
  // 10:00: one session — channel 2 opens it, channel 3 right after (a cascade), channel 1 again, channel 4
  // right after it (known before the session), a gone video, then channel 5.
  history.watchNew(2, '2024-01-10', 1, { at: '10:00' });
  history.watchNew(3, '2024-01-10', 1);
  history.watchNew(1, '2024-01-10', 1);
  history.watchNew(4, '2024-01-10', 1);
  history.watchNew(null, '2024-01-10', 1);
  history.watchNew(5, '2024-01-10', 1);
  // Channel 6 discovered by a day event (no hour); channel 7 by a viewing the selection leaves out.
  history.watchNew(6, '2024-01-11', 1, { at: 'day' });
  const [left] = history.watchNew(7, '2024-01-12', 1, { at: '08:00' });
  history.watchNew(7, '2024-01-13', 1, { at: '08:00' });
  // Channels 3 and 4 get to 5 videos; channel 8 was discovered before the period.
  history.watchNew(3, '2024-02-01', 4);
  history.watchNew(4, '2024-02-02', 4);
  history.watchNew(8, '2023-06-01', 1);
  history.watchNew(8, '2024-02-03', 1);

  const kindOf = (paths: ReturnType<typeof discoveryPaths>, channel: number) =>
    PATH_KINDS[paths.kind[channel] as number] as PathKind | undefined;

  it('tells alone, start, cascade, known, gone, without hour and left out by the filters', () => {
    const { prepared, selection, index } = relationship(history, year(2024));
    const video7 = prepared.videoIndexById.get(videoId(left as number)) as number;
    const indices = selection.indices.filter((viewing) => prepared.video[viewing] !== video7);
    const range = { from: dayNumOf('2024-01-01'), to: dayNumOf('2024-12-31') };
    const paths = discoveryPaths(prepared, indices, selection.watched, range);
    expect([1, 2, 3, 4, 5, 6, 7, 8].map((n) => kindOf(paths, index(n)))).toEqual([
      'alone',
      'start',
      'cascade',
      'known',
      'gone',
      'noHour',
      'filtered',
      undefined,
    ]);
    expect(paths.from[index(3)]).toBe(index(2));
    expect(paths.from[index(4)]).toBe(index(1));
    expect(paths.from[index(5)]).toBe(-1);
  });

  it('counts the kinds, the coverage of the hours and the channels that led to discoveries', () => {
    const { prepared, selection, badges, rows, range, index } = relationship(history, year(2024));
    const paths = discoveryPaths(prepared, selection.indices, selection.watched, range);
    const figure = discoveryFigure(paths, badges, rows, range);
    // In the whole selection, channel 7 was discovered alone in its session.
    expect(figure.discovered).toBe(7);
    expect(figure.byKind).toEqual([2, 1, 1, 1, 1, 1, 0]);
    expect([figure.inSelection, figure.withHour]).toEqual([7, 6]);
    expect(figure.byYear).toEqual([{ year: 2024, byKind: [2, 1, 1, 1, 1, 1, 0] }]);
    // Channels 3 and 4 have 5 videos: channel 1 (20 min watched) comes before channel 2 (10 min).
    expect(figure.leaders).toEqual([
      { channel: index(1), led: [index(4)] },
      { channel: index(2), led: [index(3)] },
    ]);
    expect(discoveryFigure(paths, badges, rows, null).discovered).toBe(0);
  });
});

describe('the slices of the relationship (D-66, D-69, D-71)', () => {
  const history = new History();
  history.watchNew(1, '2023-03-01', 10);
  history.watchNew(2, '2023-03-02', 1, { at: '08:00' });
  history.watchNew(2, '2023-03-09', 1);

  it('are valid slices', () => {
    expect(SliceSchema.safeParse({ kind: 'badge', badge: 'marathon' }).success).toBe(true);
    expect(SliceSchema.safeParse({ kind: 'badge', badge: 'gold' }).success).toBe(false);
    expect(SliceSchema.safeParse({ kind: 'lifespan', min: 7, max: 29 }).success).toBe(true);
    expect(SliceSchema.safeParse({ kind: 'lifespan', min: null, max: null }).success).toBe(false);
    expect(SliceSchema.safeParse({ kind: 'path', how: 'cascade' }).success).toBe(true);
    expect(SliceSchema.safeParse({ kind: 'path', how: 'magic' }).success).toBe(false);
  });

  it('keep every viewing of the channels with the badge, the lifespan or the path', () => {
    const { prepared, selection, badges, range } = relationship(history);
    const paths = discoveryPaths(prepared, selection.indices, selection.watched, range);
    const context = { badges, paths };
    const count = (slice: Parameters<typeof applySlices>[2][number]) =>
      applySlices(prepared, selection.indices, [slice], context).length;
    expect(count({ kind: 'badge', badge: 'crush' })).toBe(10);
    expect(count({ kind: 'badge', badge: 'marathon' })).toBe(10);
    expect(count({ kind: 'lifespan', min: 7, max: 29 })).toBe(2);
    expect(count({ kind: 'lifespan', min: 0, max: 0 })).toBe(10);
    expect(count({ kind: 'path', how: 'alone' })).toBe(2);
    expect(count({ kind: 'path', how: 'start' })).toBe(10);
  });

  it('match nothing without what they need', () => {
    const { prepared, selection } = relationship(history);
    for (const slice of [
      { kind: 'badge', badge: 'crush' },
      { kind: 'lifespan', min: 0, max: null },
      { kind: 'path', how: 'start' },
    ] as const)
      expect(applySlices(prepared, selection.indices, [slice])).toHaveLength(0);
    expect(allViewings(prepared)).toHaveLength(12);
  });
});

describe('drawing loyal or passing (D-72)', () => {
  it('keeps every series, one per group and class of size, and finds the point under the pointer', () => {
    const points: FidelityPoint[] = [
      { x: 1, y: 2, size: 4, group: 'other' },
      { x: 2, y: 50, size: 25, group: 'both' },
      { x: 3, y: 9, size: 12, group: 'other' },
    ];
    const series = fidelitySeries(points);
    expect(series).toHaveLength(FIDELITY_GROUPS.length * FIDELITY_SIZES.length);
    const seriesOf = (point: number) => series.findIndex((entry) => entry.points.includes(point));
    expect(series[seriesOf(0)]).toMatchObject({ group: 'other', size: 5 });
    expect(series[seriesOf(1)]).toMatchObject({ group: 'both', size: 26 });
    expect(series[seriesOf(2)]).toMatchObject({ group: 'other', size: 13 });
    const option = fidelityOption({
      theme: 'light',
      points,
      series,
      maxYears: 3,
      tooltip: (i) => html`#${i}`,
    });
    const drawn = option.series as { largeThreshold: number; data: number[][] }[];
    expect(drawn).toHaveLength(series.length);
    // An empty series stays out of the "large" mode.
    expect(drawn.every((entry) => entry.largeThreshold === 1)).toBe(true);
    expect(drawn[seriesOf(1)]?.data).toEqual([[2, 50]]);
    const tooltip = (option.tooltip as { formatter: (params: unknown) => string }).formatter;
    expect(tooltip({ dataIndex: 0, seriesIndex: seriesOf(1) })).toBe('#1');
  });
});
