import { describe, expect, it } from 'vitest';
import type { Dataset } from '../src/core/dataset.ts';
import {
  activityRanges,
  applySlices,
  hourCoverage,
  hourProfile,
  JOURNEE_HOURS,
  journeeClock,
  journeeDay,
  journeeHour,
  journeeWeekday,
  longestSessions,
  prepareDataset,
  type Selection,
  SliceSchema,
  select,
  sessionDurationS,
  sessionStats,
  sessions,
  weekdayCounts,
} from '../src/core/query/index.ts';
import { DEFAULT_FILTERS, DEFAULT_WATCH_TIME } from '../src/core/settings.ts';
import { dayNumOf } from '../src/core/time.ts';
import { coveragePercent } from '../src/ui/figures/Hours.tsx';
import { channel, video, watch } from './fixtures/backup.ts';
import { datasetFrom } from './fixtures/dataset.ts';

/**
 * Hours, days of the week and sessions (P3; D-56 to D-60). Every video lasts 10 min (600 s) unless said
 * otherwise, and the default settings count it whole: a viewing's estimated end is its opening + 10 min.
 * Instants are UTC; Paris is UTC+1 in winter, UTC+2 in summer.
 */
type Event = [video: number, watchedAt: string];

function datasetOf(events: Event[], durations: Record<number, number> = {}): Dataset {
  const videos = [...new Set(events.map(([n]) => n))].sort((a, b) => a - b);
  return datasetFrom({
    channels: [channel(1)],
    videos: videos.map((n) => video(n, 1, n in durations ? { durationS: durations[n] } : {})),
    watchEvents: events.map(([n, at]) => watch(n, at)),
    progressObservations: [],
  });
}

function setup(events: Event[], durations: Record<number, number> = {}) {
  const dataset = datasetOf(events, durations);
  const prepared = prepareDataset(dataset);
  const selection: Selection = select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, '2026-12-07');
  /** Index of the viewing of video `n` (each video watched once in these fixtures). */
  const indexOf = (n: number) => {
    const videoIndex = prepared.videoIndexById.get(`vid${String(n).padStart(8, '0')}`);
    const index = dataset.viewings.findIndex((viewing) => viewing.video === videoIndex);
    if (index < 0) throw new Error(`no viewing of video ${n}`);
    return index;
  };
  return { dataset, prepared, selection, indexOf };
}

describe('hour and day of the week at the changes of time (Europe/Paris)', () => {
  const { prepared, selection, indexOf } = setup([
    [1, '2024-03-31T00:30:00.000Z'], // 01:30 CET, Sunday
    [2, '2024-03-31T01:30:00.000Z'], // 03:30 CEST: 02:00–03:00 does not exist that night
    [3, '2024-10-26T22:30:00.000Z'], // 00:30 CEST on Sunday 27, still Saturday in UTC
    [4, '2024-10-27T00:30:00.000Z'], // 02:30 CEST
    [5, '2024-10-27T01:30:00.000Z'], // 02:30 CET, the same clock hour an hour later
    [6, '2024-10-27T05:00:00.000Z'], // 06:00 CET
  ]);
  const profile = hourProfile(prepared, selection.indices, selection.watched);

  it('reads the local hour and day of the week precomputed by the preparation', () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => prepared.hour[indexOf(n)])).toEqual([1, 3, 0, 2, 2, 6]);
    // Every viewing is on a Sunday, local day, even the one still on Saturday in UTC.
    expect([1, 2, 3, 4, 5, 6].map((n) => prepared.weekday[indexOf(n)])).toEqual([6, 6, 6, 6, 6, 6]);
  });

  it('counts each viewing in its local hour, the repeated hour twice', () => {
    expect([...profile.byHour.viewings]).toEqual(
      Array.from({ length: 24 }, (_, hour) => ({ 0: 1, 1: 1, 2: 2, 3: 1, 6: 1 })[hour] ?? 0),
    );
    expect(profile.byHour.watchedS[2]).toBe(1200);
    expect(profile.byWeekday.viewings[6]).toBe(6);
  });

  it('puts the night before 5 h on the row of the day before in the hour × day grid', () => {
    const cell = (row: number, hour: number) => profile.grid.viewings[row * 24 + hour];
    expect(cell(5, 0)).toBe(1); // Saturday's row, 0 h
    expect(cell(5, 2)).toBe(2);
    expect(cell(6, 6)).toBe(1); // Sunday's row, 6 h
    expect(cell(6, 2)).toBe(0);
  });

  it('measures the gaps of sessions in real time, not on the clock', () => {
    const { prepared: p, selection: s } = setup([
      [1, '2024-10-27T00:50:00.000Z'], // 02:50 CEST, ends 01:00 UTC
      [2, '2024-10-27T01:10:00.000Z'], // 02:10 CET: earlier on the clock, 10 min later in fact
      [3, '2024-03-31T00:55:00.000Z'], // 01:55 CET, ends 01:05 UTC (03:05 CEST)
      [4, '2024-03-31T01:30:00.000Z'], // 03:30 CEST: 25 min later in fact
    ]);
    const list = sessions(p, s.indices, s.watched);
    expect(list.map((session) => [session.viewings, sessionDurationS(session)])).toEqual([
      [2, 45 * 60],
      [2, 30 * 60],
    ]);
  });
});

describe('coverage of the hour (D-13, D-59)', () => {
  it('counts the viewings whose hour is known among a set', () => {
    const { prepared, selection } = setup([
      [1, '2024-05-01T10:00:00.000Z'],
      [2, '2024-05-01'],
      [3, '2024-05-02T10:00:00.000Z'],
      [4, '2024-05-03'],
    ]);
    expect(hourCoverage(prepared, selection.indices)).toEqual({
      viewings: 4,
      known: 2,
      share: 0.5,
      low: true,
    });
    expect(hourCoverage(prepared, new Uint32Array(0))).toEqual({
      viewings: 0,
      known: 0,
      share: null,
      low: false,
    });
    // The profile gives the same coverage; the hourless viewings still count by day of the week.
    const profile = hourProfile(prepared, selection.indices, selection.watched);
    expect(profile.coverage).toEqual(hourCoverage(prepared, selection.indices));
    expect([...profile.byWeekday.viewings]).toEqual([0, 0, 2, 1, 1, 0, 0]); // Wednesday to Friday
    expect(profile.byHour.viewings.reduce((sum, count) => sum + count, 0)).toBe(2);
  });

  it('warns below 90 %, not at 90 %', () => {
    const events = (known: number, unknown: number): Event[] => [
      ...Array.from(
        { length: known },
        (_, i): Event => [i + 1, `2024-05-${String(i + 1).padStart(2, '0')}T10:00:00.000Z`],
      ),
      ...Array.from(
        { length: unknown },
        (_, i): Event => [100 + i, `2024-06-${String(i + 1).padStart(2, '0')}`],
      ),
    ];
    const at90 = setup(events(9, 1));
    expect(hourCoverage(at90.prepared, at90.selection.indices)).toMatchObject({ share: 0.9, low: false });
    const below = setup(events(8, 1));
    expect(hourCoverage(below.prepared, below.selection.indices).low).toBe(true);
  });

  it('shows tenths of a percent rounded down, so that a low coverage never shows 90 %', () => {
    expect(coveragePercent(0.89996)).toBe(89.9);
    expect(coveragePercent(0.992)).toBe(99.2);
    expect(coveragePercent(1)).toBe(100);
  });
});

describe('sessions (D-57)', () => {
  it('joins a viewing opened 29 min after the estimated end, not 30 or 31', () => {
    const { prepared, selection, indexOf } = setup([
      [1, '2024-05-01T10:00:00.000Z'], // ends 10:10
      [2, '2024-05-01T10:39:00.000Z'], // 29 min after: same session, ends 10:49
      [3, '2024-05-01T11:20:00.000Z'], // 31 min after: new session, ends 11:30
      [4, '2024-05-01T12:00:00.000Z'], // exactly 30 min after: new session
    ]);
    const list = sessions(prepared, selection.indices, selection.watched);
    expect(list.map((session) => [session.first, session.last, session.viewings])).toEqual([
      [indexOf(1), indexOf(2), 2],
      [indexOf(3), indexOf(3), 1],
      [indexOf(4), indexOf(4), 1],
    ]);
    expect(sessionDurationS(list[0] as (typeof list)[0])).toBe(49 * 60);
    // With a gap of 32 min, all four are one session.
    expect(sessions(prepared, selection.indices, selection.watched, 32 * 60_000)[0]?.viewings).toBe(4);
  });

  it('measures from the latest estimated end: an overlapped short video does not shorten the session', () => {
    const { prepared, selection } = setup(
      [
        [1, '2024-05-01T10:00:00.000Z'], // 1 h: ends 11:00
        [2, '2024-05-01T10:05:00.000Z'], // 10 min: ends 10:15, inside the first
        [3, '2024-05-01T11:20:00.000Z'], // 20 min after 11:00: same session
      ],
      { 1: 3600 },
    );
    const [only] = sessions(prepared, selection.indices, selection.watched);
    expect(only?.viewings).toBe(3);
    expect(sessionDurationS(only as NonNullable<typeof only>)).toBe(90 * 60);
    expect(only?.watchedS).toBe(3600 + 600 + 600);
  });

  it('crosses midnight and belongs to the journée of its start', () => {
    const { prepared, selection } = setup([
      [1, '2024-05-01T21:50:00.000Z'], // 23:50 CEST on Wednesday
      [2, '2024-05-01T22:10:00.000Z'], // 00:10 CEST on Thursday
      [3, '2024-05-01T22:30:00.000Z'], // 00:30
    ]);
    const list = sessions(prepared, selection.indices, selection.watched);
    expect(list).toHaveLength(1);
    const [only] = list;
    expect(only?.viewings).toBe(3);
    const first = only?.first as number;
    expect(journeeDay(prepared.dayNum[first] as number, prepared.hour[first] as number)).toBe(
      dayNumOf('2024-05-01'),
    );
    expect(sessionStats(prepared, list)?.start.median).toBe(journeeHour(23) * 60 + 50);
  });

  it('ignores the viewings without an hour: they neither join nor cut a session', () => {
    const { prepared, selection, indexOf } = setup([
      [1, '2024-05-01T10:00:00.000Z'],
      [2, '2024-05-01'], // known by its day only
      [3, '2024-05-01T10:20:00.000Z'],
    ]);
    const list = sessions(prepared, selection.indices, selection.watched);
    expect(list.map((session) => [session.first, session.last, session.viewings])).toEqual([
      [indexOf(1), indexOf(3), 2],
    ]);
  });

  it('sorts the viewings by first opening when the set is not in that order', () => {
    const { prepared, selection } = setup([
      [1, '2024-05-01T10:00:00.000Z'],
      [2, '2024-05-01T10:15:00.000Z'],
      [3, '2024-05-02T10:00:00.000Z'],
    ]);
    const reversed = Uint32Array.from([...selection.indices].reverse());
    expect(sessions(prepared, reversed, selection.watched)).toEqual(
      sessions(prepared, selection.indices, selection.watched),
    );
  });

  it('gives the count, the share of single viewings, mean and median durations, the start quartiles', () => {
    const { prepared, selection } = setup(
      [
        [1, '2024-05-01T16:00:00.000Z'], // 18:00 CEST, 10 min
        [2, '2024-05-02T17:00:00.000Z'], // 19:00, 10 min, then 3 joins: 19:00–19:40
        [3, '2024-05-02T17:30:00.000Z'],
        [4, '2024-05-03T18:00:00.000Z'], // 20:00, 1 h
        [5, '2024-05-04T23:00:00.000Z'], // 01:00 on the 5th, journée of the 4th: the latest start
      ],
      { 4: 3600 },
    );
    const list = sessions(prepared, selection.indices, selection.watched);
    expect(list.map(sessionDurationS)).toEqual([600, 2400, 3600, 600]);
    const stats = sessionStats(prepared, list);
    expect(stats).toMatchObject({ count: 4, single: 3, meanS: 1800, medianS: 1500 });
    // Starts in minutes since 5 h: 13 h, 14 h, 15 h, 20 h.
    expect(stats?.start).toEqual({ q1: 14 * 60 - 15, median: 14.5 * 60, q3: 16 * 60 + 15 });
    expect(journeeClock(stats?.start.median as number)).toEqual({ hour: 19, minute: 30 });
    expect(journeeClock(20 * 60)).toEqual({ hour: 1, minute: 0 });
    expect(longestSessions(list, 2).map(sessionDurationS)).toEqual([3600, 2400]);
    // On a tie, the earlier session first; never more than asked.
    expect(longestSessions(list, 10)).toEqual([list[2], list[1], list[0], list[3]]);
    expect(longestSessions(list, 0)).toEqual([]);
    expect(sessionStats(prepared, [])).toBeNull();
  });
});

describe('activity range of a journée (D-56, D-58)', () => {
  it('runs from the first opening to the latest estimated end, the night until 5 h included', () => {
    const { prepared, selection } = setup([
      [1, '2024-05-01T06:00:00.000Z'], // 08:00 CEST on the 1st
      [2, '2024-05-01T22:30:00.000Z'], // 00:30 on the 2nd: still the journée of the 1st, ends 00:40
      [3, '2024-05-02T03:30:00.000Z'], // 05:30 on the 2nd: the journée of the 2nd
      [4, '2024-05-03'], // no hour: no range
    ]);
    const ranges = activityRanges(prepared, selection.indices, selection.watched);
    expect(ranges).toEqual({
      journees: 2,
      rangeS: (16 * 60 + 40) * 60 + 600,
      watchedS: 3 * 600,
      overFull: 0,
    });
  });

  it('counts the journées whose watched time exceeds the range (videos that overlap)', () => {
    const { prepared, selection } = setup([
      [1, '2024-05-01T10:00:00.000Z'],
      [2, '2024-05-01T10:01:00.000Z'], // range 11 min, 20 min watched
      [3, '2024-05-02T10:00:00.000Z'],
    ]);
    expect(activityRanges(prepared, selection.indices, selection.watched)).toEqual({
      journees: 2,
      rangeS: 11 * 60 + 10 * 60,
      watchedS: 3 * 600,
      overFull: 1,
    });
  });

  it('cuts the journée at 5 h, local time', () => {
    expect(JOURNEE_HOURS[0]).toBe(5);
    expect(JOURNEE_HOURS[23]).toBe(4);
    expect([4, 5, 0, 23].map(journeeHour)).toEqual([23, 0, 19, 18]);
    expect(journeeDay(100, 4)).toBe(99);
    expect(journeeDay(100, 5)).toBe(100);
    expect(journeeWeekday(0, 3)).toBe(6); // Monday at 3 h: the night from Sunday
    expect(journeeWeekday(0, 5)).toBe(0);
  });
});

describe('days of each day of the week in a range', () => {
  it('counts them over whole weeks and the rest', () => {
    // 2024-05-06 is a Monday; 10 days to Wednesday 15.
    const range = { from: dayNumOf('2024-05-06'), to: dayNumOf('2024-05-15') };
    expect([...weekdayCounts(range)]).toEqual([2, 2, 2, 1, 1, 1, 1]);
    expect([...weekdayCounts({ from: range.from, to: range.from })]).toEqual([1, 0, 0, 0, 0, 0, 0]);
    expect([...weekdayCounts(null)]).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});

describe('slices of hours (D-60)', () => {
  const { dataset, prepared, selection, indexOf } = setup([
    [1, '2024-05-03T23:30:00.000Z'], // 01:30 CEST on Saturday the 4th
    [2, '2024-05-04T16:00:00.000Z'], // 18:00 on Saturday
    [3, '2024-05-04'], // Saturday, no hour
    [4, '2024-05-04T16:20:00.000Z'], // 18:20 on Saturday
    [5, '2024-05-06T23:10:00.000Z'], // 01:10 on Tuesday the 7th
  ]);
  const apply = (...slices: unknown[]) =>
    [
      ...applySlices(
        prepared,
        selection.indices,
        slices.map((slice) => SliceSchema.parse(slice)),
      ),
    ].sort((a, b) => a - b);
  const indices = (...videos: number[]) => videos.map(indexOf).sort((a, b) => a - b);

  it('validates hours, days of the week and sessions', () => {
    expect(SliceSchema.safeParse({ kind: 'hour', hour: 23 }).success).toBe(true);
    expect(SliceSchema.safeParse({ kind: 'hour', hour: 24 }).success).toBe(false);
    expect(SliceSchema.safeParse({ kind: 'hour', hour: 1.5 }).success).toBe(false);
    expect(SliceSchema.safeParse({ kind: 'weekday', weekday: 6 }).success).toBe(true);
    expect(SliceSchema.safeParse({ kind: 'weekday', weekday: 7 }).success).toBe(false);
    const session = (from: string, to: string) =>
      SliceSchema.safeParse({ kind: 'session', from, to }).success;
    expect(session('2024-05-04T16:00:00.000Z', '2024-05-04T16:20:00.000Z')).toBe(true);
    expect(session('2024-05-04T16:00:00.000Z', '2024-05-04T16:00:00.000Z')).toBe(true);
    expect(session('2024-05-04T16:20:00.000Z', '2024-05-04T16:00:00.000Z')).toBe(false);
    expect(session('2024-05-04', '2024-05-04T16:00:00.000Z')).toBe(false);
  });

  it('keeps the viewings of a clock hour, never those without an hour', () => {
    expect(apply({ kind: 'hour', hour: 18 })).toEqual(indices(2, 4));
    expect(apply({ kind: 'hour', hour: 1 })).toEqual(indices(1, 5));
    expect(apply({ kind: 'hour', hour: 0 })).toEqual([]);
  });

  it('keeps every viewing of a day of the week, with or without its hour', () => {
    expect(apply({ kind: 'weekday', weekday: 5 })).toEqual(indices(1, 2, 3, 4));
    expect(apply({ kind: 'weekday', weekday: 1 })).toEqual(indices(5));
  });

  it('details a cell of the night by its calendar day and hour', () => {
    // The night from Friday to Saturday at 1 h: Saturday, from 1 h to 2 h.
    expect(apply({ kind: 'weekday', weekday: 5 }, { kind: 'hour', hour: 1 })).toEqual(indices(1));
  });

  it('keeps the viewings of a session, by the first openings of its first and last viewings', () => {
    const list = sessions(prepared, selection.indices, selection.watched);
    const saturday = list.find((session) => session.viewings === 2);
    expect(saturday).toBeDefined();
    const from = dataset.viewings[saturday?.first as number]?.at;
    const to = dataset.viewings[saturday?.last as number]?.at;
    expect(apply({ kind: 'session', from, to })).toEqual(indices(2, 4));
    // The same instant written with an offset designates the same viewings.
    expect(
      apply({ kind: 'session', from: '2024-05-04T18:00:00+02:00', to: '2024-05-04T18:20:00+02:00' }),
    ).toEqual(indices(2, 4));
  });
});
