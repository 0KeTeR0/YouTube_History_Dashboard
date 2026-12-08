import { describe, expect, it } from 'vitest';
import {
  allViewings,
  type BadgeId,
  badgesOf,
  channelBadges,
  channelStory,
  discoveryPaths,
  prepareDataset,
  select,
} from '../src/core/query/index.ts';
import {
  type BadgeSettings,
  DEFAULT_BADGES,
  DEFAULT_FILTERS,
  DEFAULT_RETENTION,
  DEFAULT_WATCH_TIME,
  type RetentionSettings,
} from '../src/core/settings.ts';
import { dayNumOf } from '../src/core/time.ts';
import { storySentence } from '../src/ui/story.ts';
import { channelId } from './fixtures/backup.ts';
import { addDays, History } from './fixtures/p5.ts';
import { loadedState } from './fixtures/ui.tsx';

/** The badges of the channels (P5, docs/05-CATALOGUE.md §6.1; D-66 to D-68) at their thresholds. */
function badgesFor(
  history: History,
  settings: Partial<BadgeSettings> = {},
  retention: RetentionSettings = DEFAULT_RETENTION,
) {
  const dataset = history.dataset();
  const prepared = prepareDataset(dataset);
  const { watched } = select(prepared, DEFAULT_WATCH_TIME, DEFAULT_FILTERS, '2026-12-07');
  const badges = channelBadges(prepared, watched, { ...DEFAULT_BADGES, ...settings }, retention);
  const index = (n: number) => prepared.channelIndexById.get(channelId(n)) as number;
  const of = (n: number) => badgesOf(badges, index(n));
  const has = (n: number, id: BadgeId) => of(n).includes(id);
  const facts = (n: number) => badges.facts[index(n)];
  return { dataset, prepared, watched, badges, index, of, has, facts };
}

const D = '2022-02-01';

describe('❤ De cœur (D-63, D-66)', () => {
  it('goes to the first heartTop channels and to the first channel of each year', () => {
    const history = new History();
    for (let k = 1; k <= 12; k++) history.watchNew(k, addDays('2025-03-01', k), k);
    history.watchNew(13, '2019-05-01', 1);
    const { badges, index, has } = badgesFor(history);
    for (let k = 3; k <= 12; k++) expect(has(k, 'heart')).toBe(true);
    expect(has(2, 'heart')).toBe(false);
    expect(has(1, 'heart')).toBe(false);
    // Channel 13 is the first of 2019, with a single video.
    expect(has(13, 'heart')).toBe(true);
    expect(badges.heartRank[index(12)]).toBe(1);
    expect(badges.heartRank[index(3)]).toBe(10);
    expect(badges.heartRank[index(13)]).toBe(0);
    expect(badges.heartYears.get(index(13))).toEqual([2019]);
    expect(badges.heartYears.get(index(12))).toEqual([2025]);
    expect(badges.counts.heart).toBe(11);
  });

  it('breaks a tie at the cut by the other measure, then by the earliest first view', () => {
    const history = new History();
    for (let k = 1; k <= 9; k++) history.watchNew(k, addDays('2025-03-01', k), 10 + k);
    // Three channels of 30 minutes: 10 and 11 with 3 videos (11 seen first), 12 with 2 videos seen earlier.
    history.watchNew(10, '2025-04-02', 3);
    history.watchNew(11, '2025-04-01', 3);
    history.watchNew(12, '2025-03-20', 2, { durationS: 900 });
    const { badges, index, has } = badgesFor(history);
    expect(badges.heartRank[index(11)]).toBe(10);
    expect(has(11, 'heart')).toBe(true);
    expect(has(10, 'heart')).toBe(false);
    expect(has(12, 'heart')).toBe(false);
  });

  it('ranks by watched time or by distinct videos, as the setting says', () => {
    const history = new History();
    history.watchNew(1, '2025-03-01', 1, { durationS: 3600 });
    history.watchNew(2, '2025-03-02', 3, { durationS: 60 });
    const watched = badgesFor(history, { heartTop: 1 });
    expect([watched.has(1, 'heart'), watched.has(2, 'heart')]).toEqual([true, false]);
    const videos = badgesFor(history, { heartTop: 1, heartMetric: 'videos' });
    expect([videos.has(1, 'heart'), videos.has(2, 'heart')]).toEqual([false, true]);
  });
});

describe('⚡ Coup de foudre and ⚡❤ Coup de foudre durable', () => {
  it('needs crushVideos distinct videos in the first windowDays days, the day of the discovery included', () => {
    const history = new History();
    history.watchNew(1, D, 5);
    history.watchNew(1, addDays(D, 29), 5);
    history.watchNew(2, D, 5);
    history.watchNew(2, addDays(D, 29), 4);
    history.watchNew(2, addDays(D, 30), 1);
    // Channel 3: 9 videos, one of them watched again within the start.
    const [again] = history.watchNew(3, D, 9);
    history.watch(again as number, addDays(D, 1));
    const { has, facts } = badgesFor(history);
    expect([facts(1)?.startVideos, facts(2)?.startVideos, facts(3)?.startVideos]).toEqual([10, 9, 9]);
    expect([has(1, 'crush'), has(2, 'crush'), has(3, 'crush')]).toEqual([true, false, false]);
  });

  it('needs crushShare % of the videos of the whole relationship in that start', () => {
    const history = new History();
    history.watchNew(1, D, 10);
    history.watchNew(1, '2022-06-01', 15);
    history.watchNew(2, D, 10);
    history.watchNew(2, '2022-06-01', 16);
    const { has } = badgesFor(history);
    expect(has(1, 'crush')).toBe(true);
    expect(has(2, 'crush')).toBe(false);
  });

  it('⚡❤ needs the start of a ⚡, whatever its share, and lastingYears calendar years', () => {
    const history = new History();
    history.watchNew(1, D, 10);
    history.watchNew(1, '2023-05-01', 10);
    history.watchNew(1, '2024-05-01', 10);
    history.watchNew(2, D, 10);
    history.watchNew(2, '2023-05-01', 20);
    history.watchNew(3, D, 9);
    history.watchNew(3, '2023-05-01', 1);
    history.watchNew(3, '2024-05-01', 1);
    const { has, facts } = badgesFor(history);
    expect([has(1, 'lasting'), has(1, 'crush')]).toEqual([true, false]);
    expect(facts(2)?.years).toBe(2);
    expect(has(2, 'lasting')).toBe(false);
    expect(has(3, 'lasting')).toBe(false);
  });
});

describe('🏛️ Fidèle and 🔥 Marathon', () => {
  it('🏛️ needs loyalYears calendar years', () => {
    const history = new History();
    for (let year = 2018; year <= 2022; year++) history.watchNew(1, `${year}-06-01`);
    for (let year = 2019; year <= 2022; year++) history.watchNew(2, `${year}-06-02`);
    const { has } = badgesFor(history);
    expect([has(1, 'loyal'), has(2, 'loyal')]).toEqual([true, false]);
  });

  it('🔥 needs marathonVideos videos in one day (a video counts once a day)', () => {
    const history = new History();
    history.watchNew(1, D, 10);
    const [again] = history.watchNew(2, D, 9);
    history.watch(again as number, D);
    history.watchNew(3, D, 9);
    history.watchNew(3, addDays(D, 1), 9);
    const { has, facts } = badgesFor(history);
    expect([has(1, 'marathon'), has(2, 'marathon'), has(3, 'marathon')]).toEqual([true, false, false]);
    expect(facts(1)?.maxDay).toBe(dayNumOf(D));
  });
});

describe('🔁 Retour de flamme (D-68)', () => {
  it('needs comebackBefore videos, a gap of comebackGapDays days, then comebackVideos videos in windowDays days', () => {
    const history = new History();
    history.watchNew(1, D, 5);
    history.watchNew(1, addDays(D, 365), 5);
    history.watchNew(2, D, 5);
    history.watchNew(2, addDays(D, 364), 5);
    history.watchNew(3, D, 4);
    history.watchNew(3, addDays(D, 365), 5);
    history.watchNew(4, D, 5);
    history.watchNew(4, addDays(D, 365), 4);
    history.watchNew(4, addDays(D, 395), 1);
    const { has, facts } = badgesFor(history);
    expect(facts(1)?.comeback).toEqual({ day: dayNumOf(D) + 365, gapDays: 365, before: 5, after: 5 });
    expect([has(1, 'comeback'), has(2, 'comeback'), has(3, 'comeback'), has(4, 'comeback')]).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it('counts distinct videos before the gap and keeps the most recent comeback', () => {
    const history = new History();
    // Channel 1: 3 videos watched twice each, then a return: not enough before.
    const first = history.watchNew(1, D, 3);
    for (const n of first) history.watch(n, addDays(D, 1));
    history.watchNew(1, addDays(D, 400), 5);
    history.watchNew(2, D, 5);
    history.watchNew(2, addDays(D, 400), 5);
    history.watchNew(2, addDays(D, 800), 5);
    const { has, facts } = badgesFor(history);
    expect(has(1, 'comeback')).toBe(false);
    expect(facts(2)?.comeback).toEqual({ day: dayNumOf(D) + 800, gapDays: 400, before: 10, after: 5 });
  });
});

describe('💔 Délaissée, judged at the day of the backup (D-66)', () => {
  it('needs neglectedVideos videos and neglectedDays days without any before the backup', () => {
    const history = new History();
    history.watchNew(1, '2025-06-01', 29);
    history.watchNew(1, '2025-12-07', 1);
    history.watchNew(2, '2025-06-01', 29);
    history.watchNew(2, '2025-12-08', 1);
    history.watchNew(3, '2020-06-01', 29);
    const { badges, has } = badgesFor(history);
    expect(badges.endDay).toBe(dayNumOf('2026-12-07'));
    expect([has(1, 'neglected'), has(2, 'neglected'), has(3, 'neglected')]).toEqual([true, false, false]);
  });
});

describe('📅 Dès la sortie and 🗄️ Rattrapage', () => {
  it('📅 needs freshViewings viewings of known publication, freshShare % of them within freshDays days', () => {
    const history = new History();
    const fresh = addDays(D, -2);
    history.watchNew(1, D, 5, { publishedAt: fresh });
    history.watchNew(1, D, 5);
    history.watchNew(2, D, 4, { publishedAt: fresh });
    history.watchNew(2, D, 6);
    history.watchNew(3, D, 5, { publishedAt: fresh });
    history.watchNew(3, D, 5);
    history.watchNew(3, D, 10, { publishedAt: null });
    history.watchNew(4, D, 9, { publishedAt: fresh });
    history.watchNew(4, D, 5, { publishedAt: null });
    history.watchNew(5, D, 5, { publishedAt: addDays(D, -3) });
    history.watchNew(5, D, 5);
    const { has, facts } = badgesFor(history);
    expect([facts(3)?.freshKnown, facts(3)?.fresh]).toEqual([10, 5]);
    expect([1, 2, 3, 4, 5].map((n) => has(n, 'fresh'))).toEqual([true, false, true, false, false]);
  });

  it('🗄️ needs a ⚡ whose start is catchUpShare % of videos older than catchUpAgeDays days', () => {
    const history = new History();
    const old = addDays(D, -366);
    const recent = addDays(D, -365);
    history.watchNew(1, D, 6, { publishedAt: old });
    history.watchNew(1, D, 4, { publishedAt: recent });
    history.watchNew(2, D, 5, { publishedAt: old });
    history.watchNew(2, D, 5, { publishedAt: recent });
    history.watchNew(3, D, 9, { publishedAt: old });
    history.watchNew(4, D, 6, { publishedAt: old });
    history.watchNew(4, D, 4, { publishedAt: null });
    const { has } = badgesFor(history);
    expect([1, 2, 3, 4].map((n) => has(n, 'catchUp'))).toEqual([true, false, false, true]);
  });
});

describe('🎯 Je finis tout and 👋 Zappée: the classes of the retention (D-67)', () => {
  /** Ten viewings with these bars (one per video). */
  const withBars = (history: History, channelN: number, bars: number[], day: string) => {
    for (const bar of bars) history.watchNew(channelN, day, 1, { bar });
  };

  it('follow the rounded mean bar and the minimum of bars of the retention', () => {
    const history = new History();
    withBars(history, 1, [89, 89, 89, 89, 89, 90, 90, 90, 90, 90], '2024-01-01');
    withBars(history, 2, [89, 89, 89, 89, 89, 89, 90, 90, 90, 90], '2024-01-02');
    withBars(history, 3, [100, 100, 100, 100, 100, 100, 100, 100, 100], '2024-01-03');
    history.watchNew(3, '2024-01-03');
    withBars(history, 4, [35, 35, 35, 35, 35, 36, 36, 36, 36, 36], '2024-01-04');
    withBars(history, 5, [35, 35, 35, 35, 35, 35, 36, 36, 36, 36], '2024-01-05');
    const { of } = badgesFor(history);
    expect([1, 2, 3, 4, 5].map((n) => of(n).filter((id) => id === 'finisher' || id === 'skipper'))).toEqual([
      ['finisher'],
      [],
      [],
      [],
      ['skipper'],
    ]);
    const stricter = badgesFor(history, {}, { ...DEFAULT_RETENTION, finishedMin: 95 });
    expect(stricter.has(1, 'finisher')).toBe(false);
  });
});

describe('badges and filters (D-66)', () => {
  it('are computed once for the whole history: a filter does not change them, a threshold does', () => {
    const history = new History();
    history.watchNew(1, '2023-02-01', 10);
    history.watchNew(2, '2025-02-01', 3);
    const state = loadedState({ dataset: history.dataset() });
    const before = state.badges.value;
    expect(before?.counts.crush).toBe(1);
    state.setFilters({ period: { kind: 'year', year: 2025 } });
    expect(state.badges.value).toBe(before);
    state.setBadges({ crushVideos: 3 });
    expect(state.badges.value?.counts.crush).toBe(2);
    state.resetAll();
    expect(state.badges.value?.counts.crush).toBe(1);
  });
});

describe('the story of a channel (D-70)', () => {
  it('tells the discovery and its path, the start, the peak, the comeback, the years and the end', () => {
    const history = new History();
    history.watchNew(2, '2021-12-30', 1, { at: '09:00' });
    history.watchNew(1, '2021-12-30', 10);
    history.watchNew(1, '2022-01-15', 2);
    history.watchNew(1, '2023-06-01', 5);
    history.watchNew(1, '2023-06-02', 13);
    const { dataset, prepared, watched, badges, index } = badgesFor(history);
    const paths = discoveryPaths(prepared, allViewings(prepared), watched, null);
    const story = channelStory(badges, index(1), paths);
    expect(story).not.toBeNull();
    expect(storySentence(story as NonNullable<typeof story>, badges, dataset)).toBe(
      'Découverte le 30/12/2021, juste après « Chaîne 2 », elle-même découverte dans la séance · ' +
        'coup de foudre : 12 vidéos en 30 jours · pic en juin 2023 (18 visionnages) · ' +
        'retour de flamme le 01/06/2023, après 1 an et 4 mois sans rien · vue sur 3 années · ' +
        'délaissée depuis 2023',
    );
  });

  it('tells a single day, and a relationship still going on', () => {
    const history = new History();
    history.watchNew(1, '2026-11-01', 2);
    history.watchNew(2, '2026-01-10', 1);
    history.watchNew(2, '2026-11-20', 1);
    const { dataset, badges, index } = badgesFor(history);
    const sentence = (n: number) => {
      const story = channelStory(badges, index(n), null);
      return story === null ? '' : storySentence(story, badges, dataset);
    };
    expect(sentence(1)).toBe('Découverte le 01/11/2026 · une seule journée (2 vidéos)');
    expect(sentence(2)).toBe('Découverte le 10/01/2026 · toujours là : dernière vue le 20/11/2026');
  });
});
