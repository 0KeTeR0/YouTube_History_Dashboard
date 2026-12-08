// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slice } from '../src/core/query/index.ts';
import { App } from '../src/ui/App.tsx';
import type { AppState } from '../src/ui/state/app-state.ts';
import { channelId } from './fixtures/backup.ts';
import { type FakeChart, instances } from './fixtures/echarts-fake.ts';
import { loadedState } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

beforeEach(() => {
  instances.length = 0;
});
afterEach(cleanup);

/**
 * The figures of P2 on the dataset of fixtures/ui.tsx (today 2025-07-02, backup of 2026-12-07): six viewings,
 * 3 600 s, six active days, from 2024-03-12; the history runs to the day of the backup (1 001 days).
 */
function chart(label: RegExp): FakeChart {
  const found = instances.filter(
    (entry) => !entry.disposed && label.test((entry.element as HTMLElement).getAttribute('aria-label') ?? ''),
  );
  const last = found.at(-1);
  if (last === undefined) throw new Error(`No chart ${label}`);
  return last;
}

type SeriesOption = { data: unknown[] };
const series = (entry: FakeChart, index = 0) =>
  ((entry.options.at(-1) as { series: SeriesOption[] }).series[index] as SeriesOption).data;

const detail = (state: AppState): Slice[] | null => {
  const entry = state.route.value.panel.at(-1);
  return entry?.kind === 'detail' ? entry.slices : null;
};

describe('overview (catalogue §3)', () => {
  it('shows the averages with what they divide by', () => {
    render(<App state={loadedState()} />);
    const card = screen.getByRole('heading', { name: 'Moyennes' }).parentElement as HTMLElement;
    expect(card.textContent).toMatch(/1\s001 jours de la période/);
    expect(card.textContent).toContain('du 12/03/2024 au 07/12/2026');
    expect(card.textContent).toMatch(/6 jours\s*avec au moins un visionnage retenu/);
    const rows = within(card).getAllByRole('row');
    // Per active day: 3 600 s / 6 days, 6 viewings / 6 days.
    expect(rows[1]?.textContent).toContain('10 min');
    expect(within(rows[2] as HTMLElement).getAllByRole('cell')[2]?.textContent).toBe('1');
  });

  it('shows the busiest days, which open their list', () => {
    const state = loadedState();
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('button', { name: 'mardi 12 mars 2024' }));
    expect(detail(state)).toEqual([{ kind: 'day', day: '2024-03-12' }]);
    fireEvent.click(screen.getByRole('button', { name: 'mardi 1 juillet 2025' }));
    expect(detail(state)).toEqual([{ kind: 'day', day: '2025-07-01' }]);
  });

  it('counts the gone videos of the period, whatever the other filters', async () => {
    const state = loadedState();
    render(<App state={state} />);
    const tile = () => screen.getByText('Vidéos disparues').parentElement as HTMLElement;
    expect(tile().textContent).toMatch(/^Vidéos disparues1/);
    expect(tile().textContent).toContain('20 % des 5 vidéos vues de la période');
    state.setFilters({ includeGone: false });
    await waitFor(() => expect(tile().textContent).toContain('exclues des autres chiffres par le filtre'));
    expect(tile().textContent).toMatch(/^Vidéos disparues1/);
  });

  it('draws a logo per channel; a click details the channel, in the year chosen', async () => {
    const state = loadedState();
    render(<App state={state} />);
    const logos = () => screen.getAllByRole('button', { name: /^\d\. Chaîne/ });
    expect(logos().map((logo) => logo.getAttribute('aria-label'))).toEqual([
      '1. Chaîne 1 : 30 min · 2 vidéos · 3 visionnages',
      '2. Chaîne 2 : 30 min · 2 vidéos · 2 visionnages',
    ]);
    fireEvent.click(logos()[0] as HTMLElement);
    expect(detail(state)).toEqual([{ kind: 'channel', channelId: channelId(1) }]);
    fireEvent.change(screen.getByRole('combobox', { name: 'Année du nuage' }), { target: { value: '2025' } });
    await waitFor(() => expect(logos()[0]?.getAttribute('aria-label')).toMatch(/^1\. Chaîne 2/));
    fireEvent.click(logos()[0] as HTMLElement);
    expect(detail(state)).toEqual([
      { kind: 'channel', channelId: channelId(2) },
      { kind: 'year', year: 2025 },
    ]);
  });

  it('switches to a ranking, whose bars detail their channel', async () => {
    const state = loadedState();
    render(<App state={state} />);
    fireEvent.click(screen.getByRole('button', { name: 'Vidéos' }));
    fireEvent.click(screen.getByRole('button', { name: 'Histogramme' }));
    const ranking = await waitFor(() => chart(/^Classement/));
    expect(series(ranking)).toEqual([2, 2]);
    ranking.click(1);
    expect(detail(state)).toEqual([{ kind: 'channel', channelId: channelId(2) }]);
  });
});

describe('time, calendar part (catalogue §4)', () => {
  const timeState = () => loadedState({ hash: '#/time' });

  it('shows a whole year at a time, the most recent first, and the channel of that year', async () => {
    const state = timeState();
    render(<App state={state} />);
    const years = screen.getByRole('group', { name: 'Année affichée' });
    expect(
      within(years)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['2026', '2025', '2024']);
    expect(screen.getByText(/Aucun visionnage d'une chaîne en 2026/)).toBeTruthy();
    fireEvent.click(within(years).getByRole('button', { name: '2025' }));
    await screen.findByText('Chaîne la plus regardée de 2025');
    const calendar = chart(/^Calendrier d'activité : 2025/);
    expect(series(calendar)).toHaveLength(365);
    // The days of channel 2, the channel of 2025, are marked.
    expect(series(calendar, 1)).toEqual([
      ['2025-06-03', 1],
      ['2025-07-01', 1],
    ]);
    calendar.click(151);
    expect(detail(state)).toEqual([{ kind: 'day', day: '2025-06-01' }]);
    state.closePanel();
    calendar.click(10);
    expect(detail(state)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Chaîne 2/ }));
    expect(detail(state)).toEqual([
      { kind: 'channel', channelId: channelId(2) },
      { kind: 'year', year: 2025 },
    ]);
  });

  it('greys the days outside the period', async () => {
    const state = timeState();
    state.setFilters({ period: { kind: 'range', from: '2025-06-02', to: '2025-06-30' } });
    render(<App state={state} />);
    const calendar = await waitFor(() => chart(/^Calendrier d'activité : 2025/));
    const level = (index: number) => (series(calendar)[index] as [string, number])[1];
    expect(level(150)).toBe(-1); // 2025-05-31: outside the period
    expect(level(151)).toBe(-1); // 2025-06-01: a viewing, but outside the period
    expect(level(152)).toBeGreaterThan(0); // 2025-06-02
    expect(level(160)).toBe(0); // 2025-06-10: no viewing
  });

  it('offers the last 12 months in one block', async () => {
    const state = timeState();
    state.setFilters({ period: { kind: 'last12' } });
    render(<App state={state} />);
    const years = screen.getByRole('group', { name: 'Année affichée' });
    expect(within(years).getAllByRole('button')[0]?.textContent).toBe('12 derniers mois');
    expect(await screen.findByText('Chaîne la plus regardée des 12 derniers mois')).toBeTruthy();
  });

  it('has a timeline by month, week or day, whose bars detail their bucket', async () => {
    const state = timeState();
    render(<App state={state} />);
    const timeline = chart(/^Timeline par mois/);
    // From March 2024 to December 2026, empty months included.
    expect(series(timeline)).toHaveLength(34);
    timeline.click(15);
    expect(detail(state)).toEqual([{ kind: 'month', year: 2025, month: 6 }]);
    state.closePanel();
    timeline.click(1, 1);
    expect(detail(state)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Semaine' }));
    // The same chart, its option and its clicks replaced.
    const weeks = await waitFor(() => chart(/^Timeline par semaine/));
    expect(weeks).toBe(timeline);
    expect(series(weeks)).toHaveLength(144);
    weeks.click(0);
    expect(detail(state)).toEqual([{ kind: 'week', monday: '2024-03-11' }]);
  });

  it('shows the streaks and pauses, which detail their days', () => {
    const state = timeState();
    render(<App state={state} />);
    const card = screen.getByRole('heading', { name: 'Séries' }).parentElement as HTMLElement;
    const [streak, pause] = within(card).getAllByRole('button', { name: /jours/ }) as HTMLElement[];
    expect(streak?.textContent).toBe('3 joursdu 01/06/2025 au 03/06/2025');
    expect(pause?.textContent).toBe('524 joursdu 02/07/2025 au 07/12/2026en cours');
    fireEvent.click(streak as HTMLElement);
    expect(detail(state)).toEqual([{ kind: 'days', from: '2025-06-01', to: '2025-06-03' }]);
    fireEvent.click(pause as HTMLElement);
    expect(detail(state)).toEqual([{ kind: 'days', from: '2025-07-01', to: '2026-12-08' }]);
  });

  it('runs the race month after month, each update merged; a bar details what it adds up', async () => {
    const state = timeState();
    render(<App state={state} />);
    const race = chart(/^Course des chaînes/);
    expect(series(race)).toEqual([0.5, 0.5]);
    expect(race.merges.at(-1)).toBe(true);
    expect(screen.getByText('décembre 2026')).toBeTruthy();
    race.click(1);
    expect(detail(state)).toEqual([
      { kind: 'channel', channelId: channelId(2) },
      { kind: 'days', from: '2024-03-12', to: '2026-12-07' },
    ]);
    fireEvent.input(screen.getByRole('slider', { name: 'Mois de la course' }), { target: { value: '0' } });
    await screen.findByText('mars 2024');
    expect(series(chart(/^Course des chaînes/))).toEqual([0.17, 0]);
    expect(screen.getByRole('button', { name: '▶ Lecture' })).toBeTruthy();
  });
});
