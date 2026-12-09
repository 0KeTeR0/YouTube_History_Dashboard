// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/ui/App.tsx';
import { Chart } from '../src/ui/charts/Chart.tsx';
import { channelId, videoId } from './fixtures/backup.ts';
import { instances } from './fixtures/echarts-fake.ts';
import { loadedState, renderWith } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

beforeEach(() => {
  instances.length = 0;
});
afterEach(cleanup);

/** The shell (D-41): side bar, pills, pages, side panel, common chart component. */
describe('side bar and pills', () => {
  it('shows the backup read and no pill with the defaults', () => {
    render(<App state={loadedState()} />);
    const sidebar = screen.getByRole('complementary', { name: 'Réglages et filtres' });
    expect(sidebar.textContent).toContain('test.yth-backup.json.gz');
    expect(sidebar.textContent).toContain('07/12/2026 à 20:00');
    expect(within(sidebar).queryAllByTitle('Retirer')).toHaveLength(0);
  });

  it('applies a filter everywhere at once and shows its pill; a click on the pill removes it', async () => {
    const state = loadedState();
    render(<App state={state} />);
    const viewings = () => screen.getAllByText(/^\d+$/, { selector: '.tile .v' })[1]?.textContent;
    expect(viewings()).toBe('6');
    fireEvent.click(screen.getByRole('checkbox', { name: 'Inclure les vidéos disparues' }));
    await waitFor(() => expect(viewings()).toBe('5'));
    const pill = screen.getByRole('button', { name: /Sans les vidéos disparues/ });
    fireEvent.click(pill);
    await waitFor(() => expect(viewings()).toBe('6'));
    expect(state.filters.value.includeGone).toBe(true);
    expect(screen.queryByRole('button', { name: /Sans les vidéos disparues/ })).toBeNull();
  });

  it('shows a pill for a watched-time setting and "Tout retirer" with several', async () => {
    const state = loadedState();
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Effectivement regardé (barre rouge)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Non regardé' }));
    await screen.findByRole('button', { name: /Sans barre : non regardé/ });
    expect(screen.getByRole('button', { name: /Effectivement regardé/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tout retirer' }));
    await waitFor(() => expect(state.watchTime.value.method).toBe('duration'));
    expect(state.watchTime.value.noBar).toBe('full');
  });

  it('chooses a year, a range and a slider step', async () => {
    const state = loadedState();
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('button', { name: 'Année' }));
    await waitFor(() => expect(state.filters.value.period).toEqual({ kind: 'year', year: 2025 }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Année' }), { target: { value: '2024' } });
    await waitFor(() => expect(state.filters.value.period).toEqual({ kind: 'year', year: 2024 }));
    fireEvent.click(screen.getByRole('button', { name: 'Plage' }));
    await waitFor(() =>
      expect(state.filters.value.period).toEqual({ kind: 'range', from: '2024-03-12', to: '2025-07-01' }),
    );
    fireEvent.input(screen.getByRole('slider', { name: 'Temps regardé minimal' }), {
      target: { value: '4' },
    });
    await waitFor(() => expect(state.filters.value.minWatchedS).toBe(120));
    fireEvent.input(screen.getByRole('slider', { name: 'Durée des vidéos : minimum' }), {
      target: { value: '5' },
    });
    await waitFor(() => expect(state.filters.value.durationS).toEqual({ min: 300, max: null }));
    await screen.findByRole('button', { name: /Durée ≥ 5 min/ });
  });

  it('switches the theme', () => {
    const state = loadedState();
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('button', { name: 'Sombre' }));
    expect(state.ui.value.theme).toBe('dark');
    expect(state.theme.value).toBe('dark');
  });
});

describe('pages', () => {
  it('goes from page to page', async () => {
    const state = loadedState();
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('link', { name: /Thèmes et langues/ }));
    // Without any answer of the Data API, the page says how to get one (P7).
    await screen.findByRole('heading', { name: 'Thèmes et langues' });
    expect(screen.getAllByText(/Pas encore de données de la YouTube Data API/).length).toBeGreaterThan(0);
    expect(state.route.value).toEqual({ page: 'topics', panel: [] });
    fireEvent.click(screen.getByRole('link', { name: /Mon année/ }));
    await screen.findByRole('heading', { name: 'Mon année YouTube' });
    expect(state.route.value).toEqual({ page: 'year', panel: [] });
    fireEvent.click(screen.getByRole('link', { name: /Ma relation/ }));
    await screen.findByRole('heading', { name: 'Le mur des coups de foudre' });
    expect(state.route.value).toEqual({ page: 'relationship', panel: [] });
    fireEvent.click(screen.getByRole('link', { name: 'Les chaînes' }));
    await screen.findByRole('table', { name: 'Chaînes' });
  });

  it('opens the drill-down list of a year from the overview table', async () => {
    const state = loadedState();
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('button', { name: '2024' }));
    const panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    expect(within(panel).getByRole('heading').textContent).toBe('Année 2024');
    expect(state.route.value.panel).toEqual([{ kind: 'detail', slices: [{ kind: 'year', year: 2024 }] }]);
  });

  it('searches from the top bar', async () => {
    const state = loadedState();
    render(<App state={state} />);
    const input = screen.getByRole('searchbox', { name: 'Chercher une vidéo ou une chaîne' });
    fireEvent.input(input, { target: { value: 'autre' } });
    fireEvent.submit(input.closest('form') as HTMLFormElement);
    const panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    expect(within(panel).getByRole('heading').textContent).toBe('Recherche « autre »');
    expect(within(panel).getAllByRole('row')).toHaveLength(2);
    expect(within(panel).getByText('Une autre vidéo')).toBeTruthy();
  });

  it('shows the banner of the duplicates only when there are some (D-30)', async () => {
    const plain = loadedState();
    render(<App state={plain} />);
    expect(screen.queryByRole('status')).toBeNull();
    cleanup();
    const withDuplicates = loadedState();
    const data = withDuplicates.data.value;
    if (data === null) throw new Error('not loaded');
    withDuplicates.load.value = {
      status: 'ready',
      data: {
        ...data,
        dataset: { ...data.dataset, report: { ...data.dataset.report, duplicates: 3, duplicateViewings: 2 } },
      },
    };
    render(<App state={withDuplicates} />);
    expect((await screen.findByRole('status')).textContent).toContain('2 visionnages comptés deux fois');
  });
});

describe('side panel', () => {
  it('stacks a card over the drill-down list, goes back, closes with Échap', async () => {
    const state = loadedState({ hash: '#/overview?detail=year:2025' });
    render(<App state={state} />);
    const panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    fireEvent.click(within(panel).getByRole('button', { name: 'Vidéo 1' }));
    await waitFor(() =>
      expect(state.route.value.panel.at(-1)).toEqual({ kind: 'video', videoId: videoId(1) }),
    );
    expect(within(panel).getByRole('heading', { level: 2, name: 'Fiche vidéo' })).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', { name: 'Retour' }));
    await waitFor(() => expect(state.route.value.panel).toHaveLength(1));
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(state.route.value.panel).toHaveLength(0));
    expect(screen.queryByRole('region', { name: 'Panneau de détail' })).toBeNull();
  });

  it('lists the videos and the channels of the slice, under the filters', async () => {
    const state = loadedState({ hash: `#/overview?detail=channel:${channelId(1)}` });
    render(<App state={state} />);
    const panel = await screen.findByRole('region', { name: 'Panneau de détail' });
    expect(within(panel).getByText('3 visionnages · 2 vidéos · 30 min · 1 chaîne')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('tab', { name: 'Chaînes (1)' }));
    expect(within(panel).getByRole('button', { name: 'Chaîne 1' })).toBeTruthy();
    state.setFilters({ period: { kind: 'year', year: 2024 } });
    await within(panel).findByText('1 visionnage · 1 vidéo · 10 min · 1 chaîne');
    expect(within(panel).getByText('+ filtres actifs (1)')).toBeTruthy();
  });
});

describe('the common chart component (D-23)', () => {
  it('opens the drill-down list of the slice clicked, and follows the theme', async () => {
    const state = loadedState();
    renderWith(
      state,
      <Chart
        option={{ series: [] }}
        height={100}
        label="Test"
        slicesAt={(index) => (index === 1 ? [{ kind: 'year', year: 2025 }] : null)}
      />,
    );
    expect(instances).toHaveLength(1);
    const first = instances[0];
    expect(first?.theme).toBe('yohida-light');
    expect(first?.options).toEqual([{ series: [] }]);
    first?.click(0);
    expect(state.route.value.panel).toEqual([]);
    first?.click(1);
    expect(state.route.value.panel).toEqual([{ kind: 'detail', slices: [{ kind: 'year', year: 2025 }] }]);
    state.setTheme('dark');
    await waitFor(() => expect(instances).toHaveLength(2));
    expect(first?.disposed).toBe(true);
    expect(instances[1]?.theme).toBe('yohida-dark');
    expect(instances[1]?.options).toHaveLength(1);
  });

  it('stacks on the panel when it sits inside it', () => {
    const state = loadedState({ hash: `#/overview?channel=${channelId(1)}` });
    renderWith(
      state,
      <Chart option={{}} height={100} label="Test" stack slicesAt={() => [{ kind: 'year', year: 2024 }]} />,
    );
    instances[0]?.click(0);
    expect(state.route.value.panel.map((entry) => entry.kind)).toEqual(['channel', 'detail']);
  });

  it('is clicked through the overview figure', async () => {
    const state = loadedState();
    render(<App state={state} />);
    const chart = instances.at(-1);
    chart?.click(0);
    await waitFor(() =>
      expect(state.route.value.panel).toEqual([{ kind: 'detail', slices: [{ kind: 'year', year: 2024 }] }]),
    );
  });
});
