// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slice } from '../src/core/query/index.ts';
import type { Filters, Period } from '../src/core/settings.ts';
import { App } from '../src/ui/App.tsx';
import type { AppState } from '../src/ui/state/app-state.ts';
import { channelId } from './fixtures/backup.ts';
import { type FakeChart, instances } from './fixtures/echarts-fake.ts';
import { P6_TODAY, p6History } from './fixtures/p6.ts';
import { loadedState } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

beforeEach(() => {
  instances.length = 0;
});
afterEach(cleanup);

/** "Mon année YouTube" (P6, docs/05-CATALOGUE.md §8; D-74 to D-76) on the history of fixtures/p6.ts. */
const dataset = p6History().dataset();

function yearState(period: Period = { kind: 'all' }, filters: Partial<Filters> = {}): AppState {
  const state = loadedState({ dataset, hash: '#/year', today: P6_TODAY });
  state.setFilters({ ...filters, period });
  return state;
}
const year = (y: number): Period => ({ kind: 'year', year: y });

const detail = (state: AppState): Slice[] | null => {
  const entry = state.route.value.panel.at(-1);
  return entry?.kind === 'detail' ? entry.slices : null;
};

/** The value of the tile labelled `label` (key figures of the overview and of the year). */
function tileValue(label: string): string | null {
  const tile = [...document.querySelectorAll('.tile')].find(
    (t) => t.querySelector('.k')?.textContent === label,
  );
  return tile?.querySelector('.v')?.textContent ?? null;
}
const tile = (label: string) =>
  [...document.querySelectorAll('.tile')].find(
    (t) => t.querySelector('.k')?.textContent === label,
  ) as HTMLElement;

const chapter = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('.chapter') as HTMLElement;
const bar = () => document.querySelector('.retro-bar') as HTMLElement;

function chart(label: RegExp): FakeChart {
  const found = instances.filter(
    (entry) => !entry.disposed && label.test((entry.element as HTMLElement).getAttribute('aria-label') ?? ''),
  );
  const last = found.at(-1);
  if (last === undefined) throw new Error(`No chart ${label}`);
  return last;
}

describe('the hub of the years (D-74)', () => {
  it('shows one card per year when the period is not a calendar year; a card sets the period', () => {
    for (const period of [{ kind: 'all' }, { kind: 'last12' }] as Period[]) {
      const state = yearState(period);
      render(<App state={state} />);
      const cards = [...document.querySelectorAll('.retro-card')] as HTMLElement[];
      expect(cards.map((card) => card.querySelector('.y')?.firstChild?.textContent)).toEqual([
        '2023',
        '2024',
        '2025',
        '2026',
      ]);
      expect(cards[0]?.textContent).toContain('première année · depuis le 01/03/2023');
      expect(cards[3]?.textContent).toContain("en cours · jusqu'au 07/12/2026");
      // 2026 against the same days of 2025: 6 × 10 + 2 × 20 min against 11 × 10 min.
      expect(cards[3]?.textContent).toContain('▼ 9 %');
      fireEvent.click(cards[2] as HTMLElement);
      expect(state.filters.value.period).toEqual(year(2025));
      expect(bar().textContent).toContain('2025');
      cleanup();
    }
  });

  it('says when the period is a year outside the history', () => {
    render(<App state={yearState(year(2020))} />);
    expect(screen.getByRole('status').textContent).toContain("Aucun jour de 2020 dans l'historique.");
    expect(document.querySelectorAll('.retro-card').length).toBe(4);
  });
});

describe('the page of a year', () => {
  it('shows the key figures of the overview for that year, under the filters too', async () => {
    for (const filters of [{}, { durationS: { min: 0, max: 900 } }] as Partial<Filters>[]) {
      for (const y of [2023, 2025, 2026]) {
        const state = yearState(year(y), filters);
        render(<App state={state} />);
        const labels = ['Temps regardé', 'Vidéos vues', 'Visionnages', 'Chaînes', 'Jours actifs'];
        const onYear = labels.map(tileValue);
        expect(onYear.every((value) => value !== null)).toBe(true);
        state.goTo('overview');
        await waitFor(() => expect(document.querySelector('.retro-bar')).toBeNull());
        expect(screen.getByRole('heading', { name: "Vue d'ensemble" })).toBeTruthy();
        expect(labels.map(tileValue)).toEqual(onYear);
        cleanup();
      }
    }
    // Under the duration filter, the two videos of 20 min of 2026 are left out.
    render(<App state={yearState(year(2026), { durationS: { min: 0, max: 900 } })} />);
    expect(tileValue('Visionnages')).toBe('6');
  });

  it('gives the record day and the first channel of the other pages', async () => {
    const state = yearState(year(2025));
    render(<App state={state} />);
    fireEvent.click(tile('Le plus de vidéos'));
    const fromYear = detail(state);
    expect(fromYear).toEqual([{ kind: 'day', day: '2025-02-10' }]);
    expect(tile('Le plus de vidéos').textContent).toContain('surtout');
    expect(tile('Le plus de vidéos').textContent).toContain('Chaîne 4 (5 vidéos)');
    const first = chapter("Mes chaînes de l'année").querySelector('.retro-rank li')?.textContent;
    state.goTo('channels');
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Chaîne la plus regardée, année par année' })).toBeTruthy(),
    );
    const table = screen.getByRole('heading', { name: 'Chaîne la plus regardée, année par année' })
      .parentElement as HTMLElement;
    const row = within(table)
      .getAllByRole('row')
      .find((r) => r.firstChild?.textContent === '2025') as HTMLElement;
    expect(first).toContain('Chaîne 4');
    expect(within(row).getAllByRole('button')[0]?.textContent).toContain('Chaîne 4');
  });

  it('flags the first year, without comparison, and shows its ⚡', () => {
    render(<App state={yearState(year(2023))} />);
    expect(bar().textContent).toContain('première année, depuis le 01/03/2023 · sans année précédente');
    expect(screen.getByRole('heading', { name: "Pas d'année précédente" })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: /^Par rapport à/ })).toBeNull();
    expect(chapter("Mes chaînes de l'année").textContent).not.toContain('nouvelle');
    expect(tile('Chaînes découvertes').textContent).toContain('toutes les chaînes y sont découvertes');
    expect(tile('Coups de foudre ⚡').querySelector('.v')?.textContent).toBe('1');
    expect(chapter('Découvertes et coups de foudre').querySelector('.crush')?.textContent).toContain(
      'Chaîne 1',
    );
    expect(screen.getByRole('button', { name: 'Pas d’année précédente' })).toHaveProperty('disabled', true);
  });

  it('flags the year in progress and compares it with the same days of the previous year (D-75)', () => {
    render(<App state={yearState(year(2026))} />);
    expect(bar().textContent).toContain(
      "en cours, jusqu'au 07/12/2026 · comparée aux mêmes jours de 2025 (du 1er janvier au 7 décembre)",
    );
    // 8 viewings against 11 on 1 January – 7 December 2025 (the viewing of 2025-12-20 is left out).
    expect(tile('Visionnages').textContent).toContain('▼ 27 % (11 en 2025)');
    const comparison = chapter('Par rapport à 2025');
    expect(comparison.textContent).toContain(
      'Les mêmes jours des deux années : du 1er janvier au 7 décembre',
    );
    const row = within(comparison)
      .getAllByRole('row')
      .find((r) => r.firstChild?.textContent === 'Visionnages');
    expect([...(row?.children ?? [])].map((cell) => cell.textContent)).toEqual([
      'Visionnages',
      '11',
      '8',
      '▼ 27 %',
    ]);
    expect(screen.getByRole('button', { name: 'Pas d’année suivante' })).toHaveProperty('disabled', true);
  });

  it('compares two whole years whole', () => {
    render(<App state={yearState(year(2025))} />);
    expect(bar().textContent).toContain('année entière · comparée à 2024');
    expect(chapter('Par rapport à 2024').textContent).toContain('Les deux années entières');
  });

  it('tells the moves of the top against the previous year, and the exits (D-76)', () => {
    const state = yearState(year(2025));
    render(<App state={state} />);
    const channels = chapter("Mes chaînes de l'année");
    fireEvent.click(within(channels).getByRole('button', { name: 'Vidéos' }));
    const rows = [...channels.querySelectorAll('.retro-rank li')].map((li) => li.textContent);
    expect(rows).toEqual([
      expect.stringMatching(/^1Chaîne 4.*de retour5 vidéos$/),
      expect.stringMatching(/^2Chaîne 2.*3 vidéos▼ 1re$/),
      expect.stringMatching(/^3Chaîne 7.*nouvelle2 vidéos$/),
      expect.stringMatching(/^4Chaîne 3.*1 vidéo▼ 2e$/),
      expect.stringMatching(/^5Chaîne 6.*nouvelle1 vidéo$/),
    ]);
    expect(channels.textContent).toContain(
      '2 nouvelles (découvertes en 2025), 1 de retour (pas vues en 2024)',
    );
    expect(channels.textContent).toContain('3e en 2024 → pas vue en 2025');
    // An exit not seen in the year: no viewing to list, its card opens.
    fireEvent.click(within(channels).getByRole('button', { name: /Chaîne 1.*pas vue en 2025/ }));
    expect(state.route.value.panel.at(-1)).toEqual({ kind: 'channel', channelId: channelId(1) });
  });

  it('shows the best start of a year without ⚡', () => {
    render(<App state={yearState(year(2026))} />);
    const discoveries = chapter('Découvertes et coups de foudre');
    expect(discoveries.textContent).toContain('Aucun coup de foudre découvert en 2026.');
    expect(discoveries.textContent).toContain('Le plus beau départ');
    expect(discoveries.textContent).toContain(
      '6 vidéos dans ses 30 premiers jours · découverte le 01/02/2026',
    );
  });

  it('draws the months of the year next to the same days of the previous year', () => {
    render(<App state={yearState(year(2026))} />);
    const months = chart(/^Temps regardé de 2026, mois par mois/);
    const option = months.options.at(-1) as { series: { data: (number | null)[] }[] };
    // February: 6 videos of 10 min (1 h); March: 2 of 20 min; December: up to the 7th, nothing.
    expect(option.series[1]?.data.slice(0, 3)).toEqual([0, 1, 0.7]);
    // 2025 on the same days: February 5 × 10 min, March 3 × 10 min, December cut at the 7th (nothing).
    expect(option.series[0]?.data.slice(0, 3)).toEqual([0, 0.8, 0.5]);
    expect(option.series[0]?.data[11]).toBe(0);
  });
});

describe('navigation and clicks (D-74, D-76)', () => {
  it('moves from year to year by setting the period', () => {
    const state = yearState(year(2025));
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('button', { name: 'Année 2024' }));
    expect(state.filters.value.period).toEqual(year(2024));
    fireEvent.click(screen.getByRole('button', { name: 'Année 2025' }));
    expect(state.filters.value.period).toEqual(year(2025));
    fireEvent.click(within(chapter('Par rapport à 2024')).getByRole('button', { name: '← 2024' }));
    expect(state.filters.value.period).toEqual(year(2024));
    fireEvent.click(within(bar()).getByRole('button', { name: '2026' }));
    expect(state.filters.value.period).toEqual(year(2026));
    fireEvent.click(within(bar()).getByRole('button', { name: 'Toutes' }));
    expect(state.filters.value.period).toEqual({ kind: 'all' });
    expect(document.querySelectorAll('.retro-card').length).toBe(4);
  });

  it('details what each element designates', () => {
    const state = yearState(year(2025));
    render(<App state={state} />);
    fireEvent.click(tile('Temps regardé'));
    expect(detail(state)).toEqual([{ kind: 'year', year: 2025 }]);
    fireEvent.click(chapter("Mes chaînes de l'année").querySelector('.retro-rank button') as HTMLElement);
    expect(detail(state)).toEqual([
      { kind: 'channel', channelId: channelId(4) },
      { kind: 'year', year: 2025 },
    ]);
    fireEvent.click(tile('Le plus de temps regardé'));
    expect(detail(state)).toEqual([{ kind: 'day', day: '2025-02-10' }]);
    const discovered: Slice = { kind: 'discovered', from: '2025-01-01', to: '2025-12-31' };
    fireEvent.click(tile('Chaînes découvertes'));
    expect(detail(state)).toEqual([discovered]);
    fireEvent.click(tile('Coups de foudre ⚡'));
    expect(detail(state)).toEqual([{ kind: 'badge', badge: 'crush' }, discovered]);
    const months = chart(/^Temps regardé de 2025, mois par mois/);
    months.click(1, 1);
    expect(detail(state)).toEqual([{ kind: 'month', year: 2025, month: 2 }]);
    state.closePanel();
    months.click(1, 0);
    expect(detail(state)).toBeNull();
  });
});
