// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slice } from '../src/core/query/index.ts';
import { App } from '../src/ui/App.tsx';
import { activePills } from '../src/ui/components/pills.ts';
import { sliceLabel } from '../src/ui/labels.ts';
import type { AppState } from '../src/ui/state/app-state.ts';
import { channelId } from './fixtures/backup.ts';
import { instances } from './fixtures/echarts-fake.ts';
import { History } from './fixtures/p5.ts';
import { loadedState } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

beforeEach(() => {
  instances.length = 0;
});
afterEach(cleanup);

/**
 * "Ma relation avec les chaînes" and the badges everywhere (P5). Channel 1: a ⚡ and a 🔥, 10 videos on
 * 2023-03-01; channel 2: 3 videos in 2024; channel 3: one video in 2025.
 */
function p5Dataset() {
  const history = new History();
  history.watchNew(1, '2023-03-01', 10);
  history.watchNew(2, '2024-04-01', 3);
  history.watchNew(3, '2025-05-01', 1);
  return history.dataset();
}

const dataset = p5Dataset();
const pageState = (page: string) => loadedState({ dataset, hash: `#/${page}`, today: '2026-12-07' });

const detail = (state: AppState): Slice[] | null => {
  const entry = state.route.value.panel.at(-1);
  return entry?.kind === 'detail' ? entry.slices : null;
};

const cardTop = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('.card') as HTMLElement;

describe('the relationship page (catalogue §6)', () => {
  it('shows its figures', () => {
    render(<App state={pageState('relationship')} />);
    for (const title of [
      'Les badges',
      'Le mur des coups de foudre',
      'Fidélité ou passade',
      'Les ères',
      'Anciennes et nouvelles amours',
      'Durée de vie des relations',
      'Comment je découvre',
    ])
      expect(screen.getByRole('heading', { name: title })).toBeTruthy();
  });

  it('counts the channels of the selection with each badge; a tile details them (D-66)', async () => {
    const state = pageState('relationship');
    render(<App state={state} />);
    const crush = () =>
      within(cardTop('Les badges')).getByRole('button', { name: /Coup de foudre\b(?! durable)/ });
    expect(crush().querySelector('.v')?.textContent).toBe('1');
    fireEvent.click(crush());
    expect(detail(state)).toEqual([{ kind: 'badge', badge: 'crush' }]);
    // In 2024, channel 1 is not watched: none shown, out of one in all.
    state.setFilters({ period: { kind: 'year', year: 2024 } });
    await waitFor(() => expect(crush().querySelector('.v')?.textContent).toBe('0'));
    expect(crush().textContent).toContain('sur 1 au total');
  });

  it('puts the crushes of the period on the wall', async () => {
    const state = pageState('relationship');
    render(<App state={state} />);
    expect(cardTop('Le mur des coups de foudre').textContent).toContain('Chaîne 1');
    state.setFilters({ period: { kind: 'year', year: 2025 } });
    await waitFor(() => expect(cardTop('Le mur des coups de foudre').textContent).not.toContain('Chaîne 1'));
  });
});

describe('the badges where a channel appears', () => {
  it('filters the list of the channels by badge', async () => {
    render(<App state={pageState('channels')} />);
    const list = cardTop('Toutes les chaînes');
    expect(within(list).getAllByRole('img', { name: /Coup de foudre/ }).length).toBeGreaterThan(0);
    fireEvent.change(within(list).getByRole('combobox', { name: 'Chaînes ayant tel badge' }), {
      target: { value: 'marathon' },
    });
    await waitFor(() => expect(within(list).getByText('1 sur 3 chaînes')).toBeTruthy());
  });

  it('tells the story of a channel at the head of its card, with its badges and why (D-70)', () => {
    const state = pageState('relationship');
    state.route.value = { page: 'relationship', panel: [{ kind: 'channel', channelId: channelId(1) }] };
    render(<App state={state} />);
    const story = cardTop('Son histoire');
    expect(story.textContent).toContain('Découverte le 01/03/2023 · une seule journée (10 vidéos)');
    const panel = story.closest('aside, [role="dialog"], .panel') ?? document.body;
    expect(within(panel as HTMLElement).getAllByRole('img', { name: /^🔥 Marathon/ }).length).toBeGreaterThan(
      0,
    );
  });
});

describe('the badge thresholds in the settings', () => {
  it('changes a threshold, shows its pill and resets it', async () => {
    const state = pageState('relationship');
    render(<App state={state} />);
    const slider = screen.getByRole('slider', { name: '⚡ Coup de foudre : au moins' });
    // The first step: 3 videos; channel 2 becomes a crush too.
    fireEvent.input(slider, { target: { value: '0' } });
    await waitFor(() => expect(state.badgeSettings.value.crushVideos).toBe(3));
    expect(state.badges.value?.counts.crush).toBe(2);
    const pills = activePills(
      state.watchTime.value,
      state.filters.value,
      state.retention.value,
      state.badgeSettings.value,
    );
    expect(pills.at(-1)?.label).toBe('Badges : 1 seuil modifié');
    fireEvent.click(screen.getByRole('button', { name: /^Badges : 1 seuil modifié/ }));
    await waitFor(() => expect(state.badgeSettings.value.crushVideos).toBe(10));
  });
});

describe('the slices of the relationship are named', () => {
  it('names a badge, a lifespan and a discovery path', () => {
    expect(sliceLabel({ kind: 'badge', badge: 'crush' }, dataset)).toBe('Chaînes ⚡ Coup de foudre');
    expect(sliceLabel({ kind: 'lifespan', min: 0, max: 0 }, dataset)).toBe('Relations d’un seul jour');
    expect(sliceLabel({ kind: 'lifespan', min: 400, max: 500 }, dataset)).toBe(
      'Relations de 400 à 500 jours',
    );
    expect(sliceLabel({ kind: 'path', how: 'cascade' }, dataset)).toBe(
      'Découvertes en cascade, juste après une autre découverte de la séance',
    );
  });
});
