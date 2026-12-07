import { describe, expect, it } from 'vitest';
import {
  applySlices,
  channelRows,
  completion,
  monthlySeries,
  prepareDataset,
  select,
  videoRows,
} from '../src/core/query/index.ts';
import { DEFAULT_FILTERS, DEFAULT_WATCH_TIME } from '../src/core/settings.ts';
import { dayNumOf } from '../src/core/time.ts';
import { activePills } from '../src/ui/components/pills.ts';
import { normalizeText, queryMatcher } from '../src/ui/lists/search.ts';
import { countMatches, sortRows } from '../src/ui/lists/table.ts';
import { channelId, videoId } from './fixtures/backup.ts';
import { TODAY, uiDataset } from './fixtures/ui.tsx';

const dataset = uiDataset();
const prepared = prepareDataset(dataset);
const all = select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, TODAY);
const videoIndex = (n: number) => prepared.videoIndexById.get(videoId(n)) as number;
const channelIndex = (n: number) => prepared.channelIndexById.get(channelId(n)) as number;

describe('rows of the video list', () => {
  const rows = videoRows(prepared, all.indices, all.watched);
  const row = (n: number) => rows.find((candidate) => candidate.video === videoIndex(n));

  it('has one row per video, with viewings, watched time and first and last day', () => {
    expect(rows).toHaveLength(5);
    expect(row(1)).toMatchObject({
      viewings: 2,
      watchedS: 1200,
      firstDayNum: dayNumOf('2024-03-12'),
      lastDayNum: dayNumOf('2025-06-01'),
    });
  });

  it('gives the progression: the bar of the latest viewing that has one (D-42)', () => {
    expect(row(1)?.bar).toBe(50);
    expect(row(2)?.bar).toBe(90);
    expect(row(5)?.bar).toBeNull();
    expect(row(4)?.bar).toBeNull();
  });

  it('follows the viewings it is given (a slice)', () => {
    const only2024 = applySlices(prepared, all.indices, [{ kind: 'year', year: 2024 }]);
    const sliced = videoRows(prepared, only2024, all.watched);
    // In 2024, video 1 had no bar yet: its bar belongs to the 2025 viewing (D-17).
    expect(sliced.find((candidate) => candidate.video === videoIndex(1))).toMatchObject({
      viewings: 1,
      bar: null,
    });
  });
});

describe('rows of the channel list', () => {
  const rows = channelRows(prepared, all.indices, all.watched);
  const row = (n: number) => rows.find((candidate) => candidate.channel === channelIndex(n));

  it('leaves out gone videos (no channel)', () => {
    expect(rows).toHaveLength(2);
  });

  it('counts distinct videos, viewings and watched time', () => {
    expect(row(1)).toMatchObject({ videos: 2, viewings: 3, watchedS: 1800 });
    expect(row(2)).toMatchObject({ videos: 2, viewings: 2, watchedS: 1800 });
  });

  it('averages the bars of the viewings that have one (D-42)', () => {
    expect(row(1)).toMatchObject({ barSum: 140, bars: 2 });
    expect(completion(row(1) as NonNullable<ReturnType<typeof row>>)).toBe(70);
    expect(completion(row(2) as NonNullable<ReturnType<typeof row>>)).toBe(30);
    expect(completion({ barSum: 0, bars: 0 })).toBeNull();
  });

  it('ignores the "without bar" setting: a viewing without bar never counts', () => {
    const none = select(
      prepared,
      { ...DEFAULT_WATCH_TIME, method: 'bar', noBar: 'none' },
      DEFAULT_FILTERS,
      TODAY,
    );
    const bars = channelRows(prepared, none.indices, none.watched).find(
      (candidate) => candidate.channel === channelIndex(2),
    );
    expect(bars).toMatchObject({ barSum: 30, bars: 1 });
  });

  it('gives the first and the last video', () => {
    expect(row(1)).toMatchObject({ firstVideo: videoIndex(1), lastVideo: videoIndex(2) });
    expect(row(2)).toMatchObject({ firstVideo: videoIndex(3), lastVideo: videoIndex(5) });
  });
});

describe('viewings month by month', () => {
  it('covers every month from the first to the last, empty ones included', () => {
    const channel1 = applySlices(prepared, all.indices, [{ kind: 'channel', channelId: channelId(1) }]);
    const series = monthlySeries(prepared, channel1, all.watched);
    expect(series.months).toHaveLength(16);
    expect(series.months[0]).toEqual({ year: 2024, month: 3 });
    expect(series.months.at(-1)).toEqual({ year: 2025, month: 6 });
    expect(series.viewings[0]).toBe(1);
    expect(series.viewings.at(-1)).toBe(2);
    expect(series.viewings.reduce((a, b) => a + b, 0)).toBe(3);
    expect(series.watchedS.at(-1)).toBe(1200);
  });

  it('is empty without viewing', () => {
    expect(monthlySeries(prepared, new Uint32Array(0), all.watched)).toEqual({
      months: [],
      viewings: [],
      watchedS: [],
    });
  });
});

describe('sorting and filtering the lists', () => {
  const rows = [
    { name: 'b', n: 2 },
    { name: null, n: 5 },
    { name: 'a', n: 2 },
    { name: 'c', n: null },
  ];

  it('sorts both ways, empty values last, ties in their order', () => {
    expect(sortRows(rows, (row) => row.name, 'asc').map((row) => row.name)).toEqual(['a', 'b', 'c', null]);
    expect(sortRows(rows, (row) => row.name, 'desc').map((row) => row.name)).toEqual(['c', 'b', 'a', null]);
    expect(sortRows(rows, (row) => row.n, 'desc').map((row) => row.n)).toEqual([5, 2, 2, null]);
    expect(sortRows(rows, (row) => row.n, 'asc').map((row) => row.name)).toEqual(['b', 'a', null, 'c']);
  });

  it('filters exactly / at least / at most n', () => {
    expect([1, 2, 3].filter((count) => countMatches(count, 'exactly', 2))).toEqual([2]);
    expect([1, 2, 3].filter((count) => countMatches(count, 'atLeast', 2))).toEqual([2, 3]);
    expect([1, 2, 3].filter((count) => countMatches(count, 'atMost', 2))).toEqual([1, 2]);
  });

  it('searches names without case nor accents, every word', () => {
    expect(normalizeText('Énergie ÇA Été')).toBe('energie ca ete');
    const matches = queryMatcher('ETE  ca');
    expect(matches?.(normalizeText('Énergie ÇA Été'))).toBe(true);
    expect(matches?.(normalizeText('Énergie'))).toBe(false);
    expect(queryMatcher('   ')).toBeNull();
  });
});

describe('pills of the active filters (D-43)', () => {
  it('shows none with the defaults', () => {
    expect(activePills(DEFAULT_WATCH_TIME, DEFAULT_FILTERS)).toEqual([]);
  });

  it('shows one per active filter and per setting away from its default', () => {
    const pills = activePills(
      { method: 'bar', noBar: 'none', capS: 21_600 },
      {
        period: { kind: 'range', from: '2024-01-01', to: '2024-06-30' },
        minWatchedS: 120,
        durationS: { min: 300, max: 3600 },
        includeGone: false,
      },
    );
    expect(pills.map((pill) => pill.label)).toEqual([
      'Du 01/01/2024 au 30/06/2024',
      '≥ 2 min regardées',
      'Durée 5 min – 1 h',
      'Sans les vidéos disparues',
      'Effectivement regardé',
      'Sans barre : non regardé',
      'Plafond 6 h',
    ]);
    expect(pills.find((pill) => pill.id === 'cap')?.reset).toEqual({ watchTime: { capS: 10_800 } });
    expect(pills.find((pill) => pill.id === 'period')?.reset).toEqual({
      filters: { period: { kind: 'all' } },
    });
  });

  it('labels the other periods and one-sided durations', () => {
    const label = (filters: Partial<typeof DEFAULT_FILTERS>) =>
      activePills(DEFAULT_WATCH_TIME, { ...DEFAULT_FILTERS, ...filters }).map((pill) => pill.label);
    expect(label({ period: { kind: 'year', year: 2023 } })).toEqual(['2023']);
    expect(label({ period: { kind: 'last12' } })).toEqual(['12 derniers mois']);
    expect(label({ durationS: { min: null, max: 600 } })).toEqual(['Durée ≤ 10 min']);
    expect(label({ durationS: { min: 30, max: null } })).toEqual(['Durée ≥ 30 s']);
  });

  it('does not show "without bar" when the method ignores the bar', () => {
    expect(activePills({ ...DEFAULT_WATCH_TIME, noBar: 'none' }, DEFAULT_FILTERS)).toEqual([]);
  });
});
