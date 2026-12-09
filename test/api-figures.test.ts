/**
 * The figures of the Data API in the query layer (P7, D-82, D-83): coverage, categories, languages, topics, views
 * and subscribers classes, rankings by views, gems, share of the catalogue, the slices of the API, and their
 * place in the URL and their labels. On the synthetic dataset of fixtures/p7.ts.
 */
import { describe, expect, it } from 'vitest';
import {
  apiCoverage,
  applySlices,
  catalogue,
  channelCoverage,
  channelRows,
  channelsBySubscribers,
  distribution,
  gems,
  HIDDEN_SUBSCRIBERS,
  labelDistribution,
  mostExplored,
  prepareDataset,
  rankedLabels,
  type Slice,
  SliceSchema,
  select,
  subscriberClass,
  topicDistribution,
  videoRows,
  viewClass,
  viewRanking,
} from '../src/core/query/index.ts';
import { DEFAULT_FILTERS, DEFAULT_WATCH_TIME } from '../src/core/settings.ts';
import { classLabel, languageName, sliceLabel } from '../src/ui/labels.ts';
import { decodeSlice, encodeSlice } from '../src/ui/state/route.ts';
import { channelId, videoId } from './fixtures/backup.ts';
import { p7Dataset } from './fixtures/p7.ts';
import { uiDataset } from './fixtures/ui.tsx';

const dataset = p7Dataset();
const prepared = prepareDataset(dataset);
const { indices, watched } = select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, '2026-12-07');
const videoOf = (index: number) => dataset.videos[prepared.video[index] as number]?.id;
const videosOf = (kept: Uint32Array) => [...kept].map(videoOf);

describe('dataset with the Data API', () => {
  it('reads the fields of the API once per dataset', () => {
    expect(indices).toHaveLength(10);
    expect([...prepared.videoApi]).toEqual([2, 2, 2, 2, 2, 0, 0, 1, 2]);
    expect(prepared.videoViews[0]).toBe(500);
    expect(Number.isNaN(prepared.videoViews[5] as number)).toBe(true);
    expect(dataset.categories.map((category) => category.name)).toEqual([
      'Musique',
      'Jeux vidéo',
      'Divertissement',
    ]);
    expect(prepared.languages).toEqual(['en', 'fr', 'zxx']);
    expect(dataset.topics.map((topic) => topic.id)).toEqual([
      'Action_game',
      'Entertainment',
      'Humour',
      'Music',
      'Pop_music',
      'Video_game_culture',
    ]);
    expect([...prepared.channelHidden]).toEqual([0, 1, 0, 0, 0]);
    expect([...prepared.channelApi]).toEqual([2, 2, 2, 0, 1]);
    expect(dataset.report.api).toMatchObject({
      videos: { found: 6, missing: 1, pending: 1 },
      channels: { found: 3, missing: 1, pending: 1 },
      fetchedFrom: '2026-12-07',
    });
  });
});

describe('coverage of the API', () => {
  it('counts the viewings of videos found, unknown, not asked yet and gone; and the same by channel', () => {
    expect(apiCoverage(prepared, indices)).toEqual({
      viewings: 10,
      found: 7,
      missing: 1,
      pending: 1,
      gone: 1,
    });
    expect(channelCoverage(prepared, indices)).toEqual({
      viewings: 10,
      found: 7,
      missing: 1,
      pending: 1,
      gone: 1,
    });
  });
});

describe('categories, languages and topics', () => {
  it('distributes the viewings by category, in total and year by year', () => {
    const categories = labelDistribution(prepared, indices, watched, 'category');
    expect([...categories.viewings]).toEqual([2, 3, 2]);
    expect([...categories.watchedS]).toEqual([1200, 1800, 1200]);
    expect(categories.unclassified).toBe(3);
    expect(categories.years).toEqual([2024, 2025]);
    // 2024: Jeux vidéo only (video 1, twice).
    expect([...categories.byYear.viewings]).toEqual([0, 2, 0, 2, 1, 2]);
    // Ties: the other measure, then the order of the labels.
    expect(rankedLabels(categories, 'watched')).toEqual([1, 0, 2]);
    expect(rankedLabels(categories, 'videos')).toEqual([1, 0, 2]);
  });

  it('distributes the viewings by language: the spoken one, else the title’s; undeclared apart', () => {
    const languages = labelDistribution(prepared, indices, watched, 'language');
    expect([...languages.viewings]).toEqual([2, 2, 1]);
    expect(languages.unclassified).toBe(5);
    expect(languageName('fr')).toBe('français');
    expect(languageName('zxx')).toBe('sans paroles');
    expect(languageName('qqq')).toBe('langue « qqq »');
  });

  it('counts a viewing for each topic of its video', () => {
    const topics = topicDistribution(prepared, indices, watched);
    expect([...topics.viewings]).toEqual([2, 1, 1, 2, 1, 3]);
    expect(topics.withTopic).toBe(6);
    expect(topics.withoutTopic).toBe(4);
    expect(topics.withTopicS).toBe(3600);
  });
});

describe('views and subscribers', () => {
  it('sorts views and subscribers into powers of ten, the hidden subscribers apart', () => {
    expect([999, 1000, 9999, 10_000, 999_999, 1_000_000, 99_999_999, 100_000_000].map(viewClass)).toEqual([
      0, 1, 1, 2, 3, 4, 5, 6,
    ]);
    expect([0, 999, 1000, 9_999_999, 10_000_000, 1e12].map(subscriberClass)).toEqual([0, 0, 1, 4, 5, 5]);
    const views = distribution(prepared, indices, watched, 'views');
    expect([...views.viewings]).toEqual([2, 2, 1, 0, 1, 0, 1]);
    expect(views.unclassified).toBe(3);
    const sizes = distribution(prepared, indices, watched, 'subscribers');
    expect([...sizes.viewings]).toEqual([0, 0, 4, 0, 2, 0, 1]);
    expect(sizes.viewings[HIDDEN_SUBSCRIBERS]).toBe(1);
    expect(sizes.unclassified).toBe(3);
    const rows = channelRows(prepared, indices, watched);
    expect(channelsBySubscribers(prepared, rows)).toEqual({
      counts: Int32Array.from([0, 0, 1, 0, 1, 0, 1]),
      unknown: 2,
    });
  });

  it('ranks the videos by their views today, and finds the gems', () => {
    const rows = videoRows(prepared, indices, watched);
    const ids = (list: { video: number }[]) => list.map((row) => dataset.videos[row.video]?.id);
    expect(ids(viewRanking(prepared, rows, 'desc', 3).rows)).toEqual([videoId(5), videoId(3), videoId(2)]);
    expect(ids(viewRanking(prepared, rows, 'asc', 10).rows)).toEqual([
      videoId(1),
      videoId(9),
      videoId(4),
      videoId(2),
      videoId(3),
      videoId(5),
    ]);
    // Video 1: watched on two days; video 4: finished; video 9: few views, but once and without bar.
    const found = gems(prepared, indices, rows, 20);
    expect(ids(found.rows)).toEqual([videoId(1), videoId(4)]);
    expect(found.total).toBe(2);
    // A filter that keeps one viewing of video 1 only: no longer watched again.
    const one = applySlices(prepared, indices, [{ kind: 'day', day: '2024-03-10' }]);
    expect(gems(prepared, one, videoRows(prepared, one, watched), 20).rows).toEqual([]);
  });

  it('gives the share of a catalogue, above 100 % when I watched more than it keeps', () => {
    const rows = channelRows(prepared, indices, watched);
    const row = (n: number) => rows.find((entry) => dataset.channels[entry.channel]?.id === channelId(n));
    expect(catalogue(prepared, 0, row(1)?.videos ?? 0)).toEqual({ seen: 3, total: 4, share: 0.75 });
    expect(catalogue(prepared, 2, row(3)?.videos ?? 0)).toEqual({ seen: 2, total: 1, share: 2 });
    expect(catalogue(prepared, 3, 1)).toEqual({ seen: 1, total: null, share: null });
    // Only the channels of 10 videos or more today rank among the most explored.
    expect(mostExplored(prepared, rows, 10).rows.map((entry) => entry.channel)).toEqual([1]);
  });
});

describe('slices of the Data API', () => {
  const slices: Slice[] = [
    { kind: 'category', category: '20' },
    { kind: 'topic', topic: 'Video_game_culture' },
    { kind: 'language', language: 'zxx' },
    { kind: 'views', min: null, max: 999 },
    { kind: 'subscribers', min: 1_000_000, max: 9_999_999 },
    { kind: 'hidden', what: 'subscribers' },
  ];

  it('designate the viewings of the videos and channels they describe', () => {
    const kept = slices.map((slice) => videosOf(applySlices(prepared, indices, [slice])));
    expect(kept).toEqual([
      [videoId(1), videoId(1), videoId(3)],
      [videoId(1), videoId(1), videoId(3)],
      [videoId(4)],
      [videoId(1), videoId(1)],
      [videoId(4), videoId(5)],
      [videoId(3)],
    ]);
    expect(applySlices(prepared, indices, [{ kind: 'topic', topic: 'Unknown_article' }])).toHaveLength(0);
    expect(applySlices(prepared, indices, [{ kind: 'category', category: '99' }])).toHaveLength(0);
  });

  it('go through the URL and back, invalid ones refused', () => {
    expect(slices.map(encodeSlice)).toEqual([
      'category:20',
      'topic:Video_game_culture',
      'language:zxx',
      'views:..999',
      'subscribers:1000000..9999999',
      'hidden:subscribers',
    ]);
    for (const slice of slices) expect(decodeSlice(encodeSlice(slice))).toEqual(slice);
    for (const text of [
      'category:abc',
      'language:FR',
      'topic:a,b',
      'views:..',
      'subscribers:5..1',
      'hidden:views',
    ])
      expect(decodeSlice(text)).toBeNull();
    expect(SliceSchema.safeParse({ kind: 'views', min: -1, max: 5 }).success).toBe(false);
  });

  it('have labels in French', () => {
    const labels = slices.map((slice) => sliceLabel(slice, dataset));
    expect(labels[0]).toBe('Catégorie « Jeux vidéo »');
    expect(labels[1]).toBe('Sujet « Jeux vidéo »');
    expect(labels[2]).toBe('Vidéos sans paroles');
    expect(labels[3]).toMatch(/^Vidéos de moins de 1\s000 vues \(aujourd'hui\)$/);
    expect(labels[4]).toMatch(/^Chaînes de 1\s000\s000 à 9\s999\s999 abonnés/);
    expect(labels[5]).toBe('Chaînes aux abonnés masqués');
    expect(sliceLabel({ kind: 'language', language: 'fr' }, dataset)).toBe('Vidéos en français');
    expect(sliceLabel({ kind: 'category', category: '1' }, uiDataset())).toBe('Catégorie « Catégorie n° 1 »');
    expect(classLabel('views', 0)).toMatch(/^< 1\sk$/);
    expect(classLabel('subscribers', 5)).toMatch(/^≥ 10\sM$/);
    expect(classLabel('subscribers', HIDDEN_SUBSCRIBERS)).toBe('masqués');
  });
});
