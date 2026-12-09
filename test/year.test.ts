import { describe, expect, it } from 'vitest';
import {
  bestStart,
  busiestDays,
  channelBadges,
  channelRows,
  channelRowsByYear,
  concentration,
  crushWall,
  dailySeries,
  dayString,
  discoveries,
  historyYears,
  keyFigures,
  keyFiguresByYear,
  leadingChannel,
  monthsOf,
  periodRange,
  prepareDataset,
  sameDays,
  select,
  timelineBuckets,
  topChannelByYear,
  topExits,
  topMoves,
  viewingsWithin,
  yearFacts,
  yearSpan,
  yearSummaries,
  yearTop,
} from '../src/core/query/index.ts';
import {
  DEFAULT_BADGES,
  DEFAULT_FILTERS,
  DEFAULT_RETENTION,
  DEFAULT_WATCH_TIME,
  type Filters,
} from '../src/core/settings.ts';
import { dayNumOf } from '../src/core/time.ts';
import { channelId } from './fixtures/backup.ts';
import { P6_TODAY, p6History } from './fixtures/p6.ts';

/** Mon année YouTube (P6, docs/05-CATALOGUE.md §8; D-74 to D-76), on the history of fixtures/p6.ts. */
const TODAY = P6_TODAY;

const dataset = p6History().dataset();
const prepared = prepareDataset(dataset);
const index = (n: number) => prepared.channelIndexById.get(channelId(n)) as number;
const day = (text: string) => dayNumOf(text);
const days = (range: { from: number; to: number } | null) =>
  range === null ? null : `${dayString(range.from)}..${dayString(range.to)}`;

function selection(filters: Partial<Filters> = {}) {
  return select(prepared, DEFAULT_WATCH_TIME, { ...DEFAULT_FILTERS, ...filters }, TODAY);
}
const ofYear = (year: number, filters: Partial<Filters> = {}) =>
  selection({ ...filters, period: { kind: 'year', year } });

describe('the years of the history', () => {
  it('lists the calendar years from the first viewing to the backup', () => {
    expect(historyYears(prepared.history)).toEqual([2023, 2024, 2025, 2026]);
    expect(historyYears(null)).toEqual([]);
  });

  it('flags the first year (starting late) and the year in progress', () => {
    expect(yearSpan(prepared.history, 2023)).toMatchObject({
      first: true,
      startsLate: true,
      inProgress: false,
    });
    expect(days(yearSpan(prepared.history, 2023)?.range ?? null)).toBe('2023-03-01..2023-12-31');
    expect(yearSpan(prepared.history, 2024)).toMatchObject({
      first: false,
      startsLate: false,
      inProgress: false,
    });
    expect(yearSpan(prepared.history, 2026)).toMatchObject({ first: false, inProgress: true });
    expect(days(yearSpan(prepared.history, 2026)?.range ?? null)).toBe('2026-01-01..2026-12-07');
    expect(yearSpan(prepared.history, 2022)).toBeNull();
    expect(yearSpan(prepared.history, 2027)).toBeNull();
  });

  it('a first year that starts on 1 January is the first, not a late one', () => {
    const range = { from: day('2024-01-01'), to: day('2025-06-30') };
    expect(yearSpan(range, 2024)).toMatchObject({ first: true, startsLate: false, inProgress: false });
    expect(yearSpan(range, 2025)).toMatchObject({ first: false, inProgress: true });
  });
});

describe('the same days of two years (D-75)', () => {
  it('has no previous year for the first year', () => {
    expect(sameDays(prepared.history, 2023)).toBeNull();
  });

  it('compares the year after a late first year on the days of the first', () => {
    const same = sameDays(prepared.history, 2024);
    expect(days(same?.current ?? null)).toBe('2024-03-01..2024-12-31');
    expect(days(same?.previous ?? null)).toBe('2023-03-01..2023-12-31');
    expect(same?.whole).toBe(false);
  });

  it('compares two whole years whole', () => {
    const same = sameDays(prepared.history, 2025);
    expect(days(same?.current ?? null)).toBe('2025-01-01..2025-12-31');
    expect(days(same?.previous ?? null)).toBe('2024-01-01..2024-12-31');
    expect(same?.whole).toBe(true);
  });

  it('compares the year in progress up to the same day of the previous year', () => {
    const same = sameDays(prepared.history, 2026);
    expect(days(same?.current ?? null)).toBe('2026-01-01..2026-12-07');
    expect(days(same?.previous ?? null)).toBe('2025-01-01..2025-12-07');
  });

  it('places a 29 February on the 1st of March as a start and the 28th as an end', () => {
    const fromLeapDay = { from: day('2024-02-29'), to: day('2025-12-31') };
    expect(days(sameDays(fromLeapDay, 2025)?.current ?? null)).toBe('2025-03-01..2025-12-31');
    expect(days(sameDays(fromLeapDay, 2025)?.previous ?? null)).toBe('2024-02-29..2024-12-31');
    const toLeapDay = { from: day('2027-01-01'), to: day('2028-02-29') };
    expect(days(sameDays(toLeapDay, 2028)?.current ?? null)).toBe('2028-01-01..2028-02-29');
    expect(days(sameDays(toLeapDay, 2028)?.previous ?? null)).toBe('2027-01-01..2027-02-28');
  });

  it('takes the viewings of a range of days as a subarray', () => {
    const all = selection();
    const range = { from: day('2024-02-29'), to: day('2025-02-10') };
    const expected = all.indices.filter((i) => {
      const d = prepared.dayNum[i] as number;
      return d >= range.from && d <= range.to;
    });
    expect([...viewingsWithin(prepared, all.indices, range)]).toEqual([...expected]);
    expect(
      viewingsWithin(prepared, all.indices, { from: day('2022-01-01'), to: day('2022-12-31') }).length,
    ).toBe(0);
  });
});

describe('the facts of a year equal those of the other pages for that year', () => {
  for (const filters of [{}, { minWatchedS: 0, durationS: { min: 0, max: 900 } }] as Partial<Filters>[]) {
    it(`for every year ${JSON.stringify(filters)}`, () => {
      const all = selection(filters);
      const byYear = keyFiguresByYear(prepared, all.indices, all.watched);
      const tops = topChannelByYear(channelRowsByYear(prepared, all.indices, all.watched));
      for (const year of historyYears(prepared.history)) {
        const sel = ofYear(year, filters);
        const range = periodRange(prepared, { kind: 'year', year }, TODAY);
        const span = yearSpan(prepared.history, year);
        expect(span?.range).toEqual(range);
        const facts = yearFacts(prepared, sel.indices, sel.watched, span?.range ?? { from: 0, to: -1 });
        // Overview: key figures and by year, busiest days; channels: discoveries, the first of the year,
        // concentration.
        expect(facts.figures).toEqual(keyFigures(prepared, sel.indices, sel.watched));
        expect(facts.figures).toEqual(byYear.find((entry) => entry.year === year)?.figures);
        expect(facts.busiest).toEqual(
          busiestDays(dailySeries(prepared, sel.indices, sel.watched, range ?? { from: 0, to: -1 })),
        );
        const rows = channelRows(prepared, sel.indices, sel.watched);
        expect(facts.rows).toEqual(rows);
        expect(facts.discovered).toBe(discoveries(prepared, rows, range)?.total);
        expect(yearTop(facts.rows, 'watched', 1).rows[0]).toEqual(
          tops.find((t) => t.year === year)?.byWatched,
        );
        expect(yearTop(facts.rows, 'videos', 1).rows[0]).toEqual(tops.find((t) => t.year === year)?.byVideos);
        expect(facts.concentration).toBe(concentration(rows, []).total.share);
        // The figures of time: the month buckets of the timeline.
        const buckets = timelineBuckets(facts.daily, 'month');
        expect(monthsOf(facts.daily).filter((month) => month !== null)).toEqual(buckets);
      }
    });
  }

  it('counts the watched time of the channels discovered in the year', () => {
    const sel = ofYear(2025);
    const facts = yearFacts(
      prepared,
      sel.indices,
      sel.watched,
      yearSpan(prepared.history, 2025)?.range as never,
    );
    // Channels 6 and 7 were discovered in 2025: 3 videos of 10 min.
    expect(facts.discovered).toBe(2);
    expect(facts.discoveredWatchedS).toBe(3 * 600);
    expect(facts.figures.watchedS).toBe(12 * 600);
  });

  it('the first year: every channel is discovered in it', () => {
    const sel = ofYear(2023);
    const facts = yearFacts(
      prepared,
      sel.indices,
      sel.watched,
      yearSpan(prepared.history, 2023)?.range as never,
    );
    expect(facts.discovered).toBe(facts.rows.length);
    expect(facts.discoveredWatchedS).toBe(facts.figures.watchedS);
  });

  it('shows the months of a year that starts late from its first month', () => {
    const sel = ofYear(2023);
    const facts = yearFacts(
      prepared,
      sel.indices,
      sel.watched,
      yearSpan(prepared.history, 2023)?.range as never,
    );
    const months = monthsOf(facts.daily);
    expect(months.slice(0, 2)).toEqual([null, null]);
    expect(months[2]?.viewings).toBe(10);
    expect(months.slice(2).every((month) => month !== null)).toBe(true);
  });
});

describe('the comparison with the previous year (D-75)', () => {
  it('leaves out the days of the previous year after the day of the backup', () => {
    const same = sameDays(prepared.history, 2026);
    if (same === null) throw new Error('no same days');
    const before = ofYear(2025);
    const previous = yearFacts(prepared, before.indices, before.watched, same.previous);
    // Channel 6 (2025-12-20) is not on the same days.
    expect(previous.rows.map((row) => row.channel)).not.toContain(index(6));
    expect(previous.figures.viewings).toBe(11);
    const whole = yearFacts(
      prepared,
      before.indices,
      before.watched,
      yearSpan(prepared.history, 2025)?.range as never,
    );
    expect(whole.figures.viewings).toBe(12);
  });

  it('tells new, back and ranked channels of a top', () => {
    const current = ofYear(2025);
    const previous = ofYear(2024);
    const same = sameDays(prepared.history, 2025);
    if (same === null) throw new Error('no same days');
    const facts = yearFacts(prepared, current.indices, current.watched, same.current);
    const before = yearFacts(prepared, previous.indices, previous.watched, same.previous);
    const top = yearTop(facts.rows, 'videos').rows;
    // 2025 by videos: channel 4 (5), 2 (3), 7 (2, discovered in 2025), 3 (1), 6 (1, discovered in 2025).
    expect(top.map((row) => row.channel)).toEqual([index(4), index(2), index(7), index(3), index(6)]);
    // 2024 by videos: channel 2 (4), 3 (3), 1 (1).
    expect(topMoves(prepared, top, before.rows, 'videos', same.current)).toEqual([
      { kind: 'back' },
      { kind: 'ranked', previous: 1 },
      { kind: 'new' },
      { kind: 'ranked', previous: 2 },
      { kind: 'new' },
    ]);
    const exits = topExits(facts.rows, top, yearTop(before.rows, 'videos').rows, 'videos');
    expect(exits.map((exit) => [exit.row.channel, exit.previousRank, exit.rank])).toEqual([
      [index(1), 3, null],
    ]);
  });

  it('has no move for a first year (every channel is new)', () => {
    const sel = ofYear(2023);
    const range = yearSpan(prepared.history, 2023)?.range as never;
    const facts = yearFacts(prepared, sel.indices, sel.watched, range);
    const top = yearTop(facts.rows, 'watched').rows;
    expect(topMoves(prepared, top, null, 'watched', range).every((move) => move.kind === 'new')).toBe(true);
  });
});

describe('the record day, the crushes and the best start', () => {
  it('gives the leading channel of the record day', () => {
    const sel = ofYear(2026);
    const facts = yearFacts(
      prepared,
      sel.indices,
      sel.watched,
      yearSpan(prepared.history, 2026)?.range as never,
    );
    const record = facts.busiest?.byViewings;
    expect(dayString(record?.dayNum ?? 0)).toBe('2026-02-01');
    const onDay = viewingsWithin(prepared, sel.indices, {
      from: record?.dayNum ?? 0,
      to: record?.dayNum ?? 0,
    });
    expect(leadingChannel(prepared, onDay, sel.watched, 'videos')?.channel).toBe(index(5));
  });

  it('shows the ⚡ discovered in the year, else the best start', () => {
    const all = selection();
    const badges = channelBadges(prepared, all.watched, DEFAULT_BADGES, DEFAULT_RETENTION);
    const of2023 = ofYear(2023);
    const range2023 = yearSpan(prepared.history, 2023)?.range as never;
    const rows2023 = channelRows(prepared, of2023.indices, of2023.watched);
    expect(crushWall(prepared, badges, rows2023, range2023).map((entry) => entry.facts.row.channel)).toEqual([
      index(1),
    ]);
    const of2026 = ofYear(2026);
    const range2026 = yearSpan(prepared.history, 2026)?.range as never;
    const rows2026 = channelRows(prepared, of2026.indices, of2026.watched);
    expect(crushWall(prepared, badges, rows2026, range2026)).toEqual([]);
    expect(bestStart(prepared, badges, rows2026, range2026)?.channel).toBe(index(5));
    // 2025: channels 7 (2 videos at the start) and 6 (1): channel 7.
    const of2025 = ofYear(2025);
    const rows2025 = channelRows(prepared, of2025.indices, of2025.watched);
    expect(
      bestStart(prepared, badges, rows2025, yearSpan(prepared.history, 2025)?.range as never)?.channel,
    ).toBe(index(7));
    expect(bestStart(prepared, badges, [], range2026)).toBeNull();
  });
});

describe('the summaries of the years hub', () => {
  it('equal the facts of each year, compared on the same days', () => {
    const all = selection();
    const summaries = yearSummaries(prepared, all.indices, all.watched);
    expect(summaries.map((summary) => summary.span.year)).toEqual([2023, 2024, 2025, 2026]);
    for (const summary of summaries) {
      const sel = ofYear(summary.span.year);
      expect(summary.facts).toEqual(yearFacts(prepared, sel.indices, sel.watched, summary.span.range));
    }
    expect(summaries[0]?.sameWatchedS).toBeNull();
    // 2026 vs 2025 on 1 January – 7 December: 8 videos against 11 (channel 6 left out).
    expect(summaries[3]?.sameWatchedS).toEqual({ current: 6 * 600 + 2 * 1200, previous: 11 * 600 });
    // 2024 vs 2023 from 1 March: channel 1 (2024-01-15) and channel 2 (2024-02-29) are left out.
    expect(summaries[1]?.sameWatchedS).toEqual({ current: 3 * 600, previous: 13 * 600 });
    expect(summaries[0]?.first?.channel).toBe(index(1));
  });
});
