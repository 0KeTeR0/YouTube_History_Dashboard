// @vitest-environment happy-dom
/**
 * The figures of the Data API in the interface (P7): the page "Thèmes et langues", the cards of the videos and
 * channels pages, the cards of a video and a channel, the sixth chapter of "Mon année"; every number says it is
 * today's, and a click opens the right slice. On the synthetic dataset of fixtures/p7.ts, and without any
 * answer of the API (fixtures/ui.tsx).
 */
import { cleanup, render, screen, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slice } from '../src/core/query/index.ts';
import { App } from '../src/ui/App.tsx';
import { percentText } from '../src/ui/figures/Topics.tsx';
import { changeText } from '../src/ui/figures/Year.tsx';
import type { AppState } from '../src/ui/state/app-state.ts';
import { channelId, videoId } from './fixtures/backup.ts';
import { type FakeChart, instances } from './fixtures/echarts-fake.ts';
import { p7Dataset } from './fixtures/p7.ts';
import { loadedState } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

beforeEach(() => {
  instances.length = 0;
});
afterEach(cleanup);

const dataset = p7Dataset();
const pageState = (hash: string) => loadedState({ dataset, hash, today: '2026-12-07' });

function chart(label: RegExp): FakeChart {
  const found = instances.filter(
    (entry) => !entry.disposed && label.test((entry.element as HTMLElement).getAttribute('aria-label') ?? ''),
  );
  const last = found.at(-1);
  if (last === undefined) throw new Error(`No chart ${label}`);
  return last;
}

const values = (entry: FakeChart, index = 0) =>
  ((entry.options.at(-1) as { series: { data: unknown[] }[] }).series[index] as { data: unknown[] }).data;

const detail = (state: AppState): Slice[] | null => {
  const entry = state.route.value.panel.at(-1);
  return entry?.kind === 'detail' ? entry.slices : null;
};

const cardOf = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('.card') as HTMLElement;

describe('Thèmes et langues (catalogue §9)', () => {
  it('says the numbers are today’s, and how far the API covers the period', async () => {
    render(<App state={pageState('#/topics')} />);
    await screen.findByRole('heading', { name: 'Thèmes et langues' });
    const note = document.querySelector('.content > .coverage') as HTMLElement;
    expect(note.textContent).toContain(
      "Chiffres actuels de YouTube (Data API), relevés le 07/12/2026 : pas ceux de l'époque.",
    );
    expect(note.textContent).toMatch(/Données pour 70 % des visionnages/);
    expect(note.textContent).toContain("1 visionnage d'une vidéo inconnue de YouTube aujourd'hui");
    expect(note.textContent).toContain("1 visionnage d'une vidéo pas encore demandée");
    expect(note.textContent).toContain("1 visionnage d'une vidéo disparue");
  });

  it('ranks the categories, maps them year by year; a click details a category, a cell its year', () => {
    const state = pageState('#/topics');
    render(<App state={state} />);
    const ranking = chart(/^Catégories YouTube : temps regardé$/);
    const shares = values(ranking) as number[];
    expect(shares.map((value) => Math.round(value))).toEqual([43, 29, 29]);
    ranking.click(0);
    expect(detail(state)).toEqual([{ kind: 'category', category: '20' }]);
    chart(/^Catégories YouTube par année$/).click(0);
    expect(detail(state)).toEqual([
      { kind: 'year', year: 2024 },
      { kind: 'category', category: '20' },
    ]);
    expect(within(cardOf('Catégories YouTube')).getByText(/de catégorie inconnue/)).toBeTruthy();
  });

  it('gives the broad themes and the precise topics; a click details a topic', () => {
    const state = pageState('#/topics');
    render(<App state={state} />);
    const broad = chart(/^Grands thèmes des vidéos$/);
    // Of the viewings of videos with topics: Jeux vidéo 3 of 6 viewings, by watched time 50 %.
    expect((values(broad) as number[]).map((value) => Math.round(value))).toEqual([50, 33, 17]);
    broad.click(0);
    expect(detail(state)).toEqual([{ kind: 'topic', topic: 'Video_game_culture' }]);
    expect(within(cardOf('Sujets')).getByText(/les parts ne s'additionnent pas/)).toBeTruthy();
  });

  it('ranks the languages; a click details one', () => {
    const state = pageState('#/topics');
    render(<App state={state} />);
    const languages = chart(/^Langues des vidéos : temps regardé$/);
    languages.click(2);
    expect(detail(state)).toEqual([{ kind: 'language', language: 'zxx' }]);
  });

  it('without any answer of the API, says how to get one', async () => {
    render(<App state={loadedState({ hash: '#/topics' })} />);
    await screen.findByRole('heading', { name: 'Thèmes et langues' });
    expect(screen.getByText(/Pas encore de données de la YouTube Data API/).textContent).toMatch(
      /4 vidéos et 2 chaînes à demander/,
    );
  });
});

describe('the videos page (catalogue §7)', () => {
  it('lists the most and the least viewed today, and the gems', () => {
    const state = pageState('#/videos');
    render(<App state={state} />);
    const views = cardOf('Les plus vues et les moins vues sur YouTube');
    expect(within(views).getByText(/Chiffres actuels de YouTube/)).toBeTruthy();
    const [most, least] = within(views).getAllByRole('list');
    expect(within(most as HTMLElement).getAllByRole('button')[0]?.textContent).toMatch(
      /Vidéo 5.*150\sM vues/,
    );
    expect(within(least as HTMLElement).getAllByRole('button')[0]?.textContent).toMatch(/Vidéo 1.*500 vues/);
    const gems = within(cardOf('Pépites')).getAllByRole('button');
    expect(gems.map((button) => button.textContent)).toEqual([
      expect.stringMatching(/Vidéo 1.*500 vues · vue 2 jours/),
      expect.stringMatching(/Vidéo 4.*8\sk vues · finie/),
    ]);
    gems[1]?.click();
    expect(state.route.value.panel.at(-1)).toEqual({ kind: 'video', videoId: videoId(4) });
  });

  it('distributes the viewings by views; a bar details its class', () => {
    const state = pageState('#/videos');
    render(<App state={state} />);
    chart(/^Vues des vidéos regardées : visionnages$/).click(0);
    expect(detail(state)).toEqual([{ kind: 'views', min: null, max: 999 }]);
  });
});

describe('the channels page (catalogue §5)', () => {
  it('distributes the viewings by size of channel, the hidden subscribers apart', () => {
    const state = pageState('#/channels');
    render(<App state={state} />);
    const sizes = chart(/^Abonnés des chaînes regardées : visionnages$/);
    sizes.click(6);
    expect(detail(state)).toEqual([{ kind: 'hidden', what: 'subscribers' }]);
    sizes.click(4);
    expect(detail(state)).toEqual([{ kind: 'subscribers', min: 1_000_000, max: 9_999_999 }]);
  });

  it('ranks the channels explored the most, among those of 10 videos or more', () => {
    const state = pageState('#/channels');
    render(<App state={state} />);
    const buttons = within(cardOf('Les chaînes les plus explorées')).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([
      expect.stringMatching(/Chaîne 2.*1 sur 100 \(1 %\)/),
    ]);
  });
});

describe('cards of a video and of a channel (catalogue §2)', () => {
  it('give the views of a video today, its category, language and topics', async () => {
    render(<App state={pageState(`#/videos?video=${videoId(1)}`)} />);
    const panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    expect(panel.textContent).toMatch(
      /500 vues · 10 j'aime · chiffre actuel \(relevé le 07\/12\/2026\), pas celui de l'époque/,
    );
    expect(panel.textContent).toContain('CatégorieJeux vidéo');
    expect(panel.textContent).toContain('Languefrançais');
    expect(panel.textContent).toContain("SujetsJeux d'action · Jeux vidéo");
  });

  it('say when the API does not know a video, has not been asked, or never will be', async () => {
    const texts: string[] = [];
    for (const n of [8, 6, 7]) {
      render(<App state={pageState(`#/videos?video=${videoId(n)}`)} />);
      texts.push((await screen.findByRole('region', { name: 'Panneau de détail' })).textContent ?? '');
      cleanup();
    }
    expect(texts[0]).toContain('inconnue de YouTube le 07/12/2026 : supprimée ou rendue privée depuis');
    expect(texts[1]).toContain('pas encore demandée à la Data API');
    expect(texts[2]).toContain('vidéo disparue : jamais demandée à la Data API');
  });

  it('give the share of a channel’s catalogue, its subscribers and its country', async () => {
    render(<App state={pageState(`#/channels?channel=${channelId(1)}`)} />);
    let panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    expect(panel.textContent).toMatch(/3 sur 4 vidéos \(75 %\)/);
    expect(panel.textContent).toMatch(/Abonnés10\sk · chiffre actuel/);
    expect(panel.textContent).toContain('PaysFrance');
    cleanup();
    render(<App state={pageState(`#/channels?channel=${channelId(3)}`)} />);
    panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    expect(panel.textContent).toMatch(/2 sur 1 vidéo \(> 100 %\) · plus que son catalogue actuel/);
    cleanup();
    render(<App state={pageState(`#/channels?channel=${channelId(2)}`)} />);
    panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    expect(panel.textContent).toContain('masqués par la chaîne');
  });
});

describe('Mon année, chapter 6 (D-84)', () => {
  it('writes the changes in points, one point in the singular; tiny shares as such', () => {
    expect([
      changeText(0.45, 0.37, 'points'),
      changeText(0.11, 0.1, 'points'),
      changeText(0.2, 0.2, 'points'),
    ]).toEqual(['▲ 8 pts', '▲ 1 pt', '= 0 pt']);
    expect([percentText(0.04), percentText(0), percentText(12.84)]).toEqual(['< 0,1 %', '0 %', '12,8 %']);
  });

  it('gives the categories and languages of the year; a click details one in the year', async () => {
    const state = loadedState({ dataset, hash: '#/year', today: '2026-12-07' });
    state.setFilters({ period: { kind: 'year', year: 2025 } });
    render(<App state={state} />);
    const chapter = (await screen.findByRole('heading', { name: "Thèmes et langues de l'année" })).closest(
      'section',
    ) as HTMLElement;
    const items = within(chapter).getAllByRole('listitem');
    // 2025 by watched time: Musique 40 %, Divertissement 40 %, Jeux vidéo 20 %; then English, French, no speech.
    expect(items.map((item) => item.firstChild?.textContent)).toEqual([
      'Musique',
      'Divertissement',
      'Jeux vidéo',
      'Anglais',
      'Sans paroles',
    ]);
    expect(items[0]?.textContent).toMatch(/^Musique40 %/);
    (within(items[0] as HTMLElement).getByRole('button') as HTMLElement).click();
    expect(detail(state)).toEqual([
      { kind: 'category', category: '10' },
      { kind: 'year', year: 2025 },
    ]);
  });
});
