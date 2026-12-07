// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChannelList, VideoList } from '../src/ui/lists/Lists.tsx';
import { ROW_HEIGHT, visibleRange } from '../src/ui/lists/VirtualTable.tsx';
import { ChannelCard, VideoCard } from '../src/ui/panel/Cards.tsx';
import { channel, channelId, video, videoId, watch } from './fixtures/backup.ts';
import { datasetFrom } from './fixtures/dataset.ts';
import { loadedState, renderWith } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

afterEach(cleanup);

const titles = (table: HTMLElement) =>
  [...table.querySelectorAll('tbody tr.r')].map((row) => row.querySelector('.title')?.textContent);
const header = (table: HTMLElement, name: string | RegExp) =>
  within(table.querySelector('thead') as HTMLElement).getByRole('button', { name });

/** Lists (catalogue §2): sort, filter "n", search, virtualised, links to YouTube; cards (D-42, D-44). */
describe('the video list', () => {
  it('lists every video, latest first, with its link to YouTube', () => {
    const state = loadedState();
    renderWith(state, <VideoList indices={state.selection.value} />);
    const table = screen.getByRole('table', { name: 'Vidéos' });
    expect(titles(table)).toEqual(['Une autre vidéo', 'Vidéo 3', 'Vidéo 2', 'Vidéo 1', 'Vidéo disparue']);
    const link = within(table).getAllByRole('link')[0] as HTMLAnchorElement;
    expect(link.href).toBe(`https://www.youtube.com/watch?v=${videoId(5)}`);
    expect(link.target).toBe('_blank');
    expect(link.rel).toContain('noopener');
  });

  it('sorts by each column, both ways', async () => {
    const state = loadedState();
    renderWith(state, <VideoList indices={state.selection.value} />);
    const table = screen.getByRole('table', { name: 'Vidéos' });
    fireEvent.click(header(table, 'Vidéo'));
    await waitFor(() => expect(titles(table)[0]).toBe('Une autre vidéo'));
    expect(titles(table).at(-1)).toBe('Vidéo disparue');
    expect(
      within(table)
        .getByRole('columnheader', { name: /^Vidéo/ })
        .getAttribute('aria-sort'),
    ).toBe('ascending');
    fireEvent.click(header(table, /^Vidéo/));
    await waitFor(() => expect(titles(table)[0]).toBe('Vidéo 3'));
    fireEvent.click(header(table, 'Visionnages'));
    await waitFor(() => expect(titles(table)[0]).toBe('Vidéo 1'));
    fireEvent.click(header(table, 'Barre'));
    await waitFor(() => expect(titles(table).slice(0, 3)).toEqual(['Vidéo 2', 'Vidéo 1', 'Vidéo 3']));
    fireEvent.click(header(table, 'Durée'));
    await waitFor(() => expect(titles(table)[0]).toBe('Une autre vidéo'));
    fireEvent.click(header(table, 'Publiée'));
    await waitFor(() => expect(titles(table)[0]).toBe('Une autre vidéo'));
  });

  it('filters exactly / at least / at most n viewings, and by title', async () => {
    const state = loadedState();
    renderWith(state, <VideoList indices={state.selection.value} />);
    const table = screen.getByRole('table', { name: 'Vidéos' });
    fireEvent.input(screen.getByRole('spinbutton', { name: 'Visionnages : nombre' }), {
      target: { value: '2' },
    });
    await waitFor(() => expect(titles(table)).toEqual(['Vidéo 1']));
    expect(screen.getByText('1 sur 5 vidéos')).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Visionnages : comparaison' }), {
      target: { value: 'atMost' },
    });
    await waitFor(() => expect(titles(table)).toHaveLength(5));
    fireEvent.change(screen.getByRole('combobox', { name: 'Visionnages : comparaison' }), {
      target: { value: 'exactly' },
    });
    fireEvent.input(screen.getByRole('spinbutton', { name: 'Visionnages : nombre' }), {
      target: { value: '1' },
    });
    await waitFor(() => expect(titles(table)).toHaveLength(4));
    fireEvent.input(screen.getByRole('searchbox', { name: 'Chercher un titre' }), {
      target: { value: 'VIDEO 2' },
    });
    await waitFor(() => expect(titles(table)).toEqual(['Vidéo 2']));
  });

  it('opens the card of a video in the side panel', () => {
    const state = loadedState();
    renderWith(state, <VideoList indices={state.selection.value} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vidéo 2' }));
    expect(state.route.value.panel).toEqual([{ kind: 'video', videoId: videoId(2) }]);
  });

  it('renders only the visible rows of a long list', () => {
    const count = 3000;
    const dataset = datasetFrom({
      channels: [channel(1)],
      videos: Array.from({ length: count }, (_, index) => video(index + 1, 1)),
      watchEvents: Array.from({ length: count }, (_, index) =>
        watch(index + 1, `2025-01-${String((index % 28) + 1).padStart(2, '0')}T10:00:00.000Z`),
      ),
    });
    const state = loadedState({ dataset });
    renderWith(state, <VideoList indices={state.selection.value} />);
    const table = screen.getByRole('table', { name: 'Vidéos' });
    expect(table.getAttribute('aria-rowcount')).toBe(String(count + 1));
    const rendered = within(table).getAllByRole('row').length - 1;
    expect(rendered).toBeGreaterThan(5);
    expect(rendered).toBeLessThan(60);
    const body = table.querySelector('tbody') as HTMLElement;
    expect(body.style.getPropertyValue('--rows-height')).toBe(`${count * ROW_HEIGHT}px`);
  });

  it('computes the window of rows to render', () => {
    expect(visibleRange(1000, 0, 440)).toEqual([0, 18]);
    expect(visibleRange(1000, 44 * 500, 440)).toEqual([492, 518]);
    expect(visibleRange(10, 0, 440)).toEqual([0, 10]);
    expect(visibleRange(0, 0, 440)).toEqual([0, 0]);
  });
});

describe('the channel list', () => {
  it('shows videos, viewings, watched time, completion and first and last view', () => {
    const state = loadedState();
    renderWith(state, <ChannelList indices={state.selection.value} />);
    const table = screen.getByRole('table', { name: 'Chaînes' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    const first = rows[0]?.textContent ?? '';
    expect(first).toContain('Chaîne 1');
    expect(first).toContain('70 %');
    expect(first).toContain('12/03/2024');
    expect(first).toContain('02/06/2025');
    const link = within(table).getAllByRole('link')[0] as HTMLAnchorElement;
    expect(link.href).toBe(`https://www.youtube.com/channel/${channelId(1)}`);
  });

  it('filters "exactly / at least / at most n videos watched" and sorts by completion', async () => {
    const state = loadedState();
    renderWith(state, <ChannelList indices={state.selection.value} />);
    const table = screen.getByRole('table', { name: 'Chaînes' });
    fireEvent.click(header(table, 'Complétion'));
    await waitFor(() => expect(titles(table)).toEqual(['Chaîne 1', 'Chaîne 2']));
    fireEvent.click(header(table, /Complétion/));
    await waitFor(() => expect(titles(table)).toEqual(['Chaîne 2', 'Chaîne 1']));
    fireEvent.input(screen.getByRole('spinbutton', { name: 'Vidéos vues : nombre' }), {
      target: { value: '3' },
    });
    await waitFor(() => expect(titles(table)).toEqual([]));
    expect(screen.getByText('Aucune chaîne')).toBeTruthy();
  });
});

describe('the cards', () => {
  it('channel: videos, watched time, mean completion of its bars, first and last video, its videos', () => {
    const state = loadedState();
    renderWith(state, <ChannelCard channelId={channelId(1)} />);
    expect(screen.getByRole('heading', { name: 'Chaîne 1' })).toBeTruthy();
    const tiles = [...document.querySelectorAll('.tile')].map((tile) => tile.textContent);
    expect(tiles).toEqual([
      'Vidéos vues23 visionnages',
      'Temps regardé30 mindurée des vidéos',
      'Complétion moyenne70 %sur 2 barres',
    ]);
    const facts = document.querySelector('dl')?.textContent ?? '';
    expect(facts).toContain('12/03/2024 · Vidéo 1');
    expect(facts).toContain('02/06/2025 · Vidéo 2');
    expect(within(screen.getByRole('table', { name: 'Vidéos' })).getAllByRole('row')).toHaveLength(3);
  });

  it('channel: follows the global filters (D-44)', async () => {
    const state = loadedState();
    renderWith(state, <ChannelCard channelId={channelId(1)} />);
    state.setFilters({ period: { kind: 'year', year: 2024 } });
    await screen.findByText('Selon les filtres actifs (1) de la barre latérale.');
    const tiles = [...document.querySelectorAll('.tile')].map((tile) => tile.textContent);
    expect(tiles[2]).toBe('Complétion moyenne—aucune barre');
    state.setFilters({ period: { kind: 'year', year: 2023 } });
    await screen.findByText('Aucun visionnage de cette chaîne avec les filtres actifs.');
  });

  it('video: channel, progression from the bar of its latest viewing (D-42), each viewing with its bar', () => {
    const state = loadedState();
    renderWith(state, <VideoCard videoId={videoId(1)} />);
    expect(screen.getByRole('heading', { name: 'Vidéo 1' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chaîne 1' })).toBeTruthy();
    const facts = document.querySelector('dl')?.textContent ?? '';
    expect(facts).toContain('Publiée le15/01/2020');
    expect(facts).toContain('Durée10:00');
    expect(facts).toContain('50 %');
    const rows = within(screen.getByRole('table'))
      .getAllByRole('row')
      .map((row) => row.textContent);
    expect(rows).toEqual([
      'JourHeureBarreTemps regardé',
      '12/03/202420:00sans barre10 min',
      '01/06/202510:0050 %10 min',
    ]);
  });

  it('video: a viewing without hour, a gone video, links to its channel', () => {
    const state = loadedState();
    const { unmount } = renderWith(state, <VideoCard videoId={videoId(3)} />);
    expect(screen.getByText('heure inconnue')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Chaîne 2' }));
    expect(state.route.value.panel).toEqual([{ kind: 'channel', channelId: channelId(2) }]);
    unmount();
    renderWith(state, <VideoCard videoId={videoId(4)} />);
    expect(screen.getByRole('heading', { level: 2 }).textContent).toContain('Vidéo disparue');
    expect(document.querySelector('.big-thumb')).toBeNull();
  });
});
