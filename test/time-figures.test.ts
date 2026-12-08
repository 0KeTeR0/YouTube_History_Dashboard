import { describe, expect, it } from 'vitest';
import type { Dataset } from '../src/core/dataset.ts';
import {
  applySlices,
  averages,
  busiestDays,
  calendarDays,
  calendarWindows,
  channelDays,
  channelRace,
  civilOfDayNum,
  cloudRadii,
  dailySeries,
  dayNumOfCivil,
  dayString,
  defaultGranularity,
  goneVideos,
  isoWeekOf,
  keyFigures,
  levelOf,
  levelThresholds,
  packCircles,
  periodRange,
  prepareDataset,
  type Run,
  type Selection,
  select,
  streaks,
  timelineBuckets,
  topChannels,
} from '../src/core/query/index.ts';
import { DEFAULT_FILTERS, DEFAULT_WATCH_TIME, type Filters, type Period } from '../src/core/settings.ts';
import { dayNumOf, dayOfNum } from '../src/core/time.ts';
import { channel, video, watch } from './fixtures/backup.ts';
import { datasetFrom } from './fixtures/dataset.ts';

/**
 * Channel 1: videos 1, 2, 3 (10 min). Channel 2: videos 4, 5 (20 min). Channel 3: video 6 (5 min). Video 7:
 * gone. A streak across the new year, a leap day, the switch to summer time, an ISO week across two years, a
 * viewing known by its day only; the backup is from 2025-06-20 (the history ends that day).
 */
const DAYS: [string, number[]][] = [
  ['2023-12-30', [1]],
  ['2023-12-31', [4]],
  ['2024-01-01', [1, 2]],
  ['2024-01-02', [6]],
  ['2024-01-10', [5, 7]],
  ['2024-02-29', [3]],
  ['2024-03-31', [4]],
  ['2024-12-30', [2]],
  ['2025-01-05', [6]],
];

function timeDataset(): Dataset {
  const built = datasetFrom({
    channels: [channel(1), channel(2), channel(3)],
    videos: [
      video(1, 1),
      video(2, 1),
      video(3, 1),
      video(4, 2, { durationS: 1200 }),
      video(5, 2, { durationS: 1200 }),
      video(6, 3, { durationS: 300 }),
      video(7, null),
    ],
    watchEvents: [
      ...DAYS.flatMap(([day, videos]) => videos.map((n) => watch(n, `${day}T12:00:00.000Z`))),
      watch(1, '2025-06-15'),
    ],
    progressObservations: [],
  });
  return {
    ...built,
    sources: { ...built.sources, backup: { ...built.sources.backup, createdAt: '2025-06-20T10:00:00.000Z' } },
  };
}

const dataset = timeDataset();
const prepared = prepareDataset(dataset);
const TODAY = '2025-06-20';
const d = dayNumOf;

const selectWith = (overrides: Partial<Filters> = {}): Selection =>
  select(prepared, DEFAULT_WATCH_TIME, { ...DEFAULT_FILTERS, ...overrides }, TODAY);
const rangeOf = (period: Period) => {
  const range = periodRange(prepared, period, TODAY);
  if (range === null) throw new Error('empty period');
  return range;
};
const dailyOf = (period: Period, selection = selectWith({ period })) =>
  dailySeries(prepared, selection.indices, selection.watched, rangeOf(period));

const PERIODS: Period[] = [
  { kind: 'all' },
  { kind: 'year', year: 2024 },
  { kind: 'last12' },
  { kind: 'range', from: '2024-01-02', to: '2024-03-31' },
];

describe('calendar arithmetic on day numbers', () => {
  it('agrees with the Date of the tests on every day of three centuries', () => {
    const wrong: number[] = [];
    for (let dayNum = d('1900-01-01'); dayNum <= d('2200-12-31'); dayNum += 1) {
      const { year, month, day } = civilOfDayNum(dayNum);
      if (dayString(dayNum) !== dayOfNum(dayNum) || dayNumOfCivil(year, month, day) !== dayNum)
        wrong.push(dayNum);
    }
    expect(wrong).toEqual([]);
  });

  it('knows the leap days', () => {
    expect(dayString(dayNumOfCivil(2024, 2, 29))).toBe('2024-02-29');
    expect(dayString(dayNumOfCivil(2100, 2, 29))).toBe('2100-03-01');
    expect(dayString(dayNumOfCivil(2000, 2, 29))).toBe('2000-02-29');
    expect(dayString(dayNumOfCivil(2024, 13, 1))).toBe('2025-01-01');
  });

  it('gives ISO 8601 weeks: Monday to Sunday, the year of their Thursday', () => {
    const cases: [string, number, number, string][] = [
      ['2021-01-03', 2020, 53, '2020-12-28'],
      ['2021-01-04', 2021, 1, '2021-01-04'],
      ['2024-12-30', 2025, 1, '2024-12-30'],
      ['2025-01-05', 2025, 1, '2024-12-30'],
      ['2026-01-01', 2026, 1, '2025-12-29'],
      ['2027-01-01', 2026, 53, '2026-12-28'],
      ['2008-12-29', 2009, 1, '2008-12-29'],
      ['2010-01-03', 2009, 53, '2009-12-28'],
      ['2024-03-31', 2024, 13, '2024-03-25'],
    ];
    for (const [day, year, week, monday] of cases) {
      expect(isoWeekOf(d(day))).toEqual({ year, week, monday: d(monday) });
    }
  });

  it('gives the ISO week of an independent computation for every day of 2000 to 2040', () => {
    const wrong: string[] = [];
    for (let dayNum = d('2000-01-01'); dayNum <= d('2040-12-31'); dayNum++) {
      const date = new Date(dayNum * 86_400_000);
      const thursday = new Date(date);
      thursday.setUTCDate(date.getUTCDate() + 3 - ((date.getUTCDay() + 6) % 7));
      const january4 = new Date(Date.UTC(thursday.getUTCFullYear(), 0, 4));
      const week =
        1 +
        Math.round(
          ((thursday.getTime() - january4.getTime()) / 86_400_000 - 3 + ((january4.getUTCDay() + 6) % 7)) / 7,
        );
      const iso = isoWeekOf(dayNum);
      if (iso.year !== thursday.getUTCFullYear() || iso.week !== week) wrong.push(dayString(dayNum));
    }
    expect(wrong).toEqual([]);
  });
});

describe('days of the period within the history', () => {
  it('runs from the first viewing to the day of the backup', () => {
    expect(prepared.history).toEqual({ from: d('2023-12-30'), to: d('2025-06-20') });
    expect(periodRange(prepared, { kind: 'all' }, TODAY)).toEqual(prepared.history);
  });

  it('clips the period to the history', () => {
    expect(rangeOf({ kind: 'year', year: 2023 })).toEqual({ from: d('2023-12-30'), to: d('2023-12-31') });
    expect(rangeOf({ kind: 'year', year: 2025 })).toEqual({ from: d('2025-01-01'), to: d('2025-06-20') });
    expect(rangeOf({ kind: 'last12' })).toEqual({ from: d('2024-06-21'), to: d('2025-06-20') });
    expect(periodRange(prepared, { kind: 'year', year: 2022 }, TODAY)).toBeNull();
    expect(periodRange(prepared, { kind: 'range', from: '2025-07-01', to: '2025-07-31' }, TODAY)).toBeNull();
  });

  it('has no history without any viewing', () => {
    const empty = prepareDataset({ ...dataset, viewings: [] });
    expect(empty.history).toBeNull();
    expect(periodRange(empty, { kind: 'all' }, TODAY)).toBeNull();
  });
});

describe('totals of the daily series, the calendar and the timeline', () => {
  const variants: Partial<Filters>[] = [{}, { includeGone: false }, { minWatchedS: 400 }];

  it('equal the key figures of the same selection', () => {
    for (const period of PERIODS) {
      for (const variant of variants) {
        const selection = selectWith({ period, ...variant });
        const figures = keyFigures(prepared, selection.indices, selection.watched);
        const daily = dailyOf(period, selection);
        expect([daily.totalViewings, daily.totalWatchedS, daily.activeDays]).toEqual([
          figures.viewings,
          figures.watchedS,
          figures.activeDays,
        ]);
        for (const granularity of ['day', 'week', 'month'] as const) {
          const buckets = timelineBuckets(daily, granularity);
          expect(buckets.reduce((sum, bucket) => sum + bucket.viewings, 0)).toBe(figures.viewings);
          expect(buckets.reduce((sum, bucket) => sum + bucket.watchedS, 0)).toBe(figures.watchedS);
        }
        for (const window of calendarWindows(period, rangeOf(period), TODAY)) {
          const days = calendarDays(window.range, daily, prepared.history);
          const inWindow = keyFigures(
            prepared,
            applySlices(prepared, selection.indices, [
              { kind: 'days', from: dayString(window.range.from), to: dayString(window.range.to) },
            ]),
            selection.watched,
          );
          expect(days.reduce((sum, day) => sum + day.viewings, 0)).toBe(inWindow.viewings);
          expect(days.reduce((sum, day) => sum + day.watchedS, 0)).toBe(inWindow.watchedS);
          expect(days.filter((day) => day.viewings > 0)).toHaveLength(inWindow.activeDays);
        }
      }
    }
  });

  it('ignore the viewings outside the range', () => {
    const selection = selectWith();
    const daily = dailySeries(prepared, selection.indices, selection.watched, {
      from: d('2024-01-01'),
      to: d('2024-01-02'),
    });
    expect([daily.totalViewings, daily.totalWatchedS, daily.activeDays]).toEqual([3, 1500, 2]);
  });
});

describe('busiest days, averages, gone videos', () => {
  it('finds the busiest day by viewings and by watched time, the earliest on a tie', () => {
    const busiest = busiestDays(dailyOf({ kind: 'all' }));
    expect(busiest?.byViewings).toEqual({ dayNum: d('2024-01-01'), viewings: 2, watchedS: 1200 });
    expect(busiest?.byWatched).toEqual({ dayNum: d('2023-12-31'), viewings: 1, watchedS: 1200 });
    expect(busiestDays(dailyOf({ kind: 'range', from: '2025-02-01', to: '2025-03-01' }))).toBeNull();
  });

  it('divides by the days of the period, in average months and years, and by the active days', () => {
    const daily = dailyOf({ kind: 'all' });
    const days = 539; // 2 days of 2023, 366 of 2024, 171 of 2025
    expect(daily.range.to - daily.range.from + 1).toBe(days);
    const result = averages({ viewings: 12, watchedS: 7800 }, days, daily.activeDays);
    expect(result?.activeDays).toBe(10);
    expect(result?.viewings.perDay).toBeCloseTo(12 / days, 12);
    expect(result?.viewings.perActiveDay).toBe(1.2);
    expect(result?.watchedS.perMonth).toBeCloseTo((7800 / days) * (365.25 / 12), 9);
    expect(result?.watchedS.perYear).toBeCloseTo((7800 / days) * 365.25, 9);
    expect(result?.years).toBeCloseTo(days / 365.25, 12);
    expect(averages({ viewings: 0, watchedS: 0 }, 10, 0)?.viewings.perActiveDay).toBeNull();
    expect(averages({ viewings: 0, watchedS: 0 }, 0, 0)).toBeNull();
  });

  it('counts the gone videos of the period whatever the other filters', () => {
    expect(goneVideos(prepared, rangeOf({ kind: 'all' }))).toEqual({ gone: 1, videos: 7 });
    expect(goneVideos(prepared, rangeOf({ kind: 'year', year: 2025 }))).toEqual({ gone: 0, videos: 2 });
    expect(goneVideos(prepared, null)).toEqual({ gone: 0, videos: 0 });
  });
});

describe('activity calendar', () => {
  it('offers the years of the period, most recent first, and the last 12 months in one block', () => {
    const years = (period: Period) =>
      calendarWindows(period, rangeOf(period), TODAY).map((window) =>
        window.kind === 'year' ? window.year : 'last12',
      );
    expect(years({ kind: 'all' })).toEqual([2025, 2024, 2023]);
    expect(years({ kind: 'year', year: 2024 })).toEqual([2024]);
    expect(years({ kind: 'last12' })).toEqual(['last12', 2025, 2024]);
    const [last12] = calendarWindows({ kind: 'last12' }, rangeOf({ kind: 'last12' }), TODAY);
    expect(last12?.range).toEqual({ from: d('2024-06-21'), to: d('2025-06-20') });
    expect(calendarWindows({ kind: 'all' }, null, TODAY)).toEqual([]);
  });

  it('draws every day of the window and tells the days outside the period and the history', () => {
    const period: Period = { kind: 'range', from: '2024-01-01', to: '2024-01-31' };
    const days = calendarDays(
      { from: d('2023-12-28'), to: d('2024-02-02') },
      dailyOf(period),
      prepared.history,
    );
    const state = (day: string) => days.find((entry) => entry.dayNum === d(day));
    expect(days).toHaveLength(37);
    expect(state('2023-12-29')?.state).toBe('before');
    expect(state('2023-12-31')?.state).toBe('out');
    expect(state('2024-01-01')).toEqual({
      dayNum: d('2024-01-01'),
      state: 'in',
      viewings: 2,
      watchedS: 1200,
    });
    expect(state('2024-01-05')).toEqual({ dayNum: d('2024-01-05'), state: 'in', viewings: 0, watchedS: 0 });
    expect(state('2024-02-01')?.state).toBe('out');
    const late = calendarDays(rangeOf({ kind: 'year', year: 2025 }), null, prepared.history);
    expect(late.every((day) => day.state === 'out')).toBe(true);
    const after = calendarDays({ from: d('2025-06-20'), to: d('2025-06-21') }, null, prepared.history);
    expect(after.map((day) => day.state)).toEqual(['out', 'after']);
  });

  it('colours by the quartiles of the active days', () => {
    const thresholds = levelThresholds([0, 1, 2, 3, 4, 5, 6, 7, 8, 0]);
    expect(thresholds).toEqual([3, 5, 7]);
    expect([0, 1, 3, 4, 5, 7, 8].map((value) => levelOf(value, thresholds))).toEqual([0, 1, 1, 2, 2, 3, 4]);
    expect(levelThresholds([0, 0])).toEqual([]);
    expect(levelOf(5, [])).toBe(1);
  });

  it('ranks the channels by watched time or videos, then by the other, then the earliest discovered', () => {
    const selection = selectWith();
    const names = (metric: 'watched' | 'videos') =>
      topChannels(prepared, selection.indices, selection.watched, metric, 5).map((row) => row.channel);
    // Watched: channel 2 and channel 1 both 3 600 s; channel 2 has fewer videos (2 < 3) → channel 1 first.
    expect(names('watched')).toEqual([0, 1, 2]);
    expect(names('videos')).toEqual([0, 1, 2]);
    const year2025 = selectWith({ period: { kind: 'year', year: 2025 } });
    expect(
      topChannels(prepared, year2025.indices, year2025.watched, 'watched', 1).map((row) => row.channel),
    ).toEqual([0]);
    expect(channelDays(prepared, selection.indices, 2)).toEqual([d('2024-01-02'), d('2025-01-05')]);
  });
});

describe('timeline', () => {
  it('cuts the period in days, ISO weeks or months, empty buckets included', () => {
    const daily = dailyOf({ kind: 'all' });
    const weeks = timelineBuckets(daily, 'week');
    expect(weeks[0]).toMatchObject({
      start: d('2023-12-25'),
      end: d('2023-12-31'),
      year: 2023,
      number: 52,
      viewings: 2,
    });
    expect(weeks[1]).toMatchObject({ start: d('2024-01-01'), year: 2024, number: 1, viewings: 3 });
    const acrossYears = weeks.find((week) => week.start === d('2024-12-30'));
    expect(acrossYears).toMatchObject({ year: 2025, number: 1, viewings: 2, watchedS: 900 });
    expect(
      weeks.every((week, index) => index === 0 || week.start - (weeks[index - 1]?.start ?? 0) === 7),
    ).toBe(true);
    const months = timelineBuckets(daily, 'month');
    expect(months).toHaveLength(19);
    expect(months.find((month) => month.year === 2024 && month.number === 2)).toMatchObject({
      start: d('2024-02-01'),
      end: d('2024-02-29'),
      viewings: 1,
    });
    expect(timelineBuckets(daily, 'day')).toHaveLength(539);
  });

  it('starts with months beyond two years, weeks beyond four months, otherwise days', () => {
    expect(defaultGranularity(731)).toBe('month');
    expect(defaultGranularity(730)).toBe('week');
    expect(defaultGranularity(121)).toBe('week');
    expect(defaultGranularity(120)).toBe('day');
  });
});

describe('streaks and pauses at the edges of the period', () => {
  const runs = (period: Period, selection?: Selection) => {
    const history = prepared.history;
    if (history === null) throw new Error('no history');
    return streaks(dailyOf(period, selection), history);
  };
  const short = (run: Run | undefined) =>
    run === undefined ? null : [dayString(run.from), dayString(run.to), run.days];

  it('over the whole history', () => {
    const result = runs({ kind: 'all' });
    expect(short(result.streaks[0])).toEqual(['2023-12-30', '2024-01-02', 4]);
    expect(result.streaks[0]).toMatchObject({ cutAtStart: false, cutAtEnd: false, ongoing: false });
    expect(result.pauses.map(short)).toEqual([
      ['2024-04-01', '2024-12-29', 273],
      ['2025-01-06', '2025-06-14', 160],
      ['2024-01-11', '2024-02-28', 49],
      ['2024-03-01', '2024-03-30', 30],
      ['2024-01-03', '2024-01-09', 7],
    ]);
    const last = runs({ kind: 'range', from: '2025-06-01', to: '2025-06-20' }).pauses.find(
      (pause) => pause.to === d('2025-06-20'),
    );
    expect(last).toMatchObject({ days: 5, ongoing: true, cutAtEnd: false });
  });

  it('counts only the part inside a period that cuts a run', () => {
    const year = runs({ kind: 'year', year: 2024 });
    expect(short(year.streaks[0])).toEqual(['2024-01-01', '2024-01-02', 2]);
    expect(year.streaks[0]).toMatchObject({ cutAtStart: true, cutAtEnd: false });
    const end = year.pauses.find((pause) => pause.to === d('2024-12-31'));
    expect(end).toMatchObject({ from: d('2024-12-31'), days: 1, cutAtEnd: true, ongoing: false });
    const range = runs({ kind: 'range', from: '2025-06-10', to: '2025-06-20' });
    expect(range.pauses.map(short)).toEqual([
      ['2025-06-10', '2025-06-14', 5],
      ['2025-06-16', '2025-06-20', 5],
    ]);
    expect(range.pauses[0]).toMatchObject({ cutAtStart: true, ongoing: false });
    expect(range.pauses[1]).toMatchObject({ cutAtEnd: false, ongoing: true });
  });

  it('follows the other filters: a day without a kept viewing is a pause', () => {
    const period: Period = { kind: 'all' };
    const result = runs(period, selectWith({ period, minWatchedS: 700 }));
    expect(result.streaks.map(short)).toContainEqual(['2023-12-31', '2023-12-31', 1]);
    expect(short(result.pauses.find((pause) => pause.from === d('2023-12-30')))).toEqual([
      '2023-12-30',
      '2023-12-30',
      1,
    ]);
  });

  it('is one pause over a period without any viewing', () => {
    const result = runs({ kind: 'range', from: '2025-02-01', to: '2025-03-01' });
    expect(result.streaks).toEqual([]);
    expect(result.pauses.map(short)).toEqual([['2025-02-01', '2025-03-01', 29]]);
  });
});

describe('race of the channels', () => {
  const selection = selectWith();
  const range = rangeOf({ kind: 'all' });

  it('cumulates the watched time month after month since the start of the period', () => {
    const race = channelRace(prepared, selection.indices, selection.watched, range, 'watched');
    expect(race.months).toHaveLength(19);
    expect(race.months[0]).toEqual({ year: 2023, month: 12 });
    expect(race.monthEnds[0]).toBe(d('2023-12-31'));
    expect(race.monthEnds.at(-1)).toBe(d('2025-06-20'));
    expect(race.channels).toEqual([0, 1, 2]);
    expect(race.tops[0]).toEqual([1, 0]);
    expect(race.values[1]).toEqual([1800, 2400, 300]);
    // February 2024: channels 1 and 2 at 2 400 s; channel 2 reached it first.
    expect(race.values[2]).toEqual([2400, 2400, 300]);
    expect(race.tops[2]).toEqual([1, 0, 2]);
    const last = race.values.at(-1) ?? [];
    expect(last.reduce((sum, value) => sum + value, 0)).toBe(
      keyFigures(prepared, selection.indices, selection.watched).watchedS,
    );
  });

  it('counts distinct videos, and keeps only the first channels', () => {
    const race = channelRace(prepared, selection.indices, selection.watched, range, 'videos', 2);
    expect(race.tops[0]).toEqual([0, 1]);
    expect(race.channels).toEqual([0, 1]);
    expect(race.values.at(-1)).toEqual([3, 2]);
    expect(race.tops.every((top) => top.length <= 2)).toBe(true);
    expect(race.tops.at(-1)).toEqual([0, 1]);
  });

  it('starts at the period', () => {
    const period: Period = { kind: 'year', year: 2025 };
    const kept = selectWith({ period });
    const race = channelRace(prepared, kept.indices, kept.watched, rangeOf(period), 'watched');
    expect(race.months.map((month) => month.month)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(race.tops[0]).toEqual([2]);
    expect(race.values.at(-1)).toEqual([600, 300]);
    expect(race.channels).toEqual([0, 2]);
  });
});

describe('cloud of logos', () => {
  it('sizes the logos by area, with a minimum', () => {
    expect(cloudRadii([100, 25, 0], 0.1)).toEqual([1, 0.5, 0.1]);
    expect(cloudRadii([0, 0], 0.2)).toEqual([0.2, 0.2]);
  });

  it('packs the circles without overlap, centred, the same way every time', () => {
    const radii = cloudRadii(
      Array.from({ length: 100 }, (_, index) => 1000 / (index + 1)),
      0.12,
    );
    const gap = 0.02;
    const centres = packCircles(radii, gap);
    expect(centres).toHaveLength(100);
    for (let i = 0; i < centres.length; i++) {
      for (let j = i + 1; j < centres.length; j++) {
        const a = centres[i] as { x: number; y: number };
        const b = centres[j] as { x: number; y: number };
        const distance = Math.hypot(a.x - b.x, a.y - b.y);
        expect(distance).toBeGreaterThanOrEqual((radii[i] as number) + (radii[j] as number) + 2 * gap - 1e-6);
      }
    }
    const left = Math.min(...centres.map((centre, index) => centre.x - (radii[index] as number) - gap));
    const right = Math.max(...centres.map((centre, index) => centre.x + (radii[index] as number) + gap));
    expect(left).toBeCloseTo(-right, 9);
    expect(packCircles(radii, gap)).toEqual(centres);
    expect(packCircles([])).toEqual([]);
    expect(packCircles([1])).toEqual([{ x: 0, y: 0 }]);
    expect(packCircles([1, 1])).toEqual([
      { x: -1, y: 0 },
      { x: 1, y: 0 },
    ]);
  });
});
