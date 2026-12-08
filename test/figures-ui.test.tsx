// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slice } from '../src/core/query/index.ts';
import { App } from '../src/ui/App.tsx';
import { cellSlices } from '../src/ui/figures/Hours.tsx';
import { entryLabel, sliceLabel } from '../src/ui/labels.ts';
import type { AppState } from '../src/ui/state/app-state.ts';
import { channelId } from './fixtures/backup.ts';
import { type FakeChart, instances } from './fixtures/echarts-fake.ts';
import { loadedState, uiDataset } from './fixtures/ui.tsx';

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
      // Both are among the first channels: the badge ❤ (D-66).
      '1. Chaîne 1 : 30 min · 2 vidéos · 3 visionnages · badges : De cœur',
      '2. Chaîne 2 : 30 min · 2 vidéos · 2 visionnages · badges : De cœur',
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
    fireEvent.click(
      within(screen.getByRole('group', { name: 'Taille selon' })).getByRole('button', { name: 'Vidéos' }),
    );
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

describe('time, hours part (catalogue §4, P3)', () => {
  const timeState = () => loadedState({ hash: '#/time' });
  const card = (title: string) =>
    screen.getByRole('heading', { name: title }).closest('.card') as HTMLElement;

  it('shows the coverage of the hour on every figure that depends on it, with a warning below 90 %', () => {
    const state = timeState();
    render(<App state={state} />);
    // Five of the six viewings have their hour (video 3 is known by its day only).
    const lines = screen.getAllByText(/^Heure connue pour/);
    expect(lines).toHaveLength(4);
    expect(lines[0]?.textContent).toBe(
      'Heure connue pour 83,3 % des visionnages de la période (5 sur 6, selon tous les filtres)',
    );
    expect(screen.getAllByText(/Couverture faible/)).toHaveLength(4);
  });

  it('drops the warning when the coverage is high enough', async () => {
    const state = timeState();
    state.setFilters({ period: { kind: 'range', from: '2025-06-01', to: '2025-06-02' } });
    render(<App state={state} />);
    // The figure is in a <b>: the text of the line is read whole.
    await waitFor(() =>
      expect(screen.getAllByText(/^Heure connue pour/).map((line) => line.textContent)).toEqual(
        Array(4).fill(
          'Heure connue pour 100 % des visionnages de la période (2 sur 2, selon tous les filtres)',
        ),
      ),
    );
    expect(screen.queryByText(/Couverture faible/)).toBeNull();
  });

  it('distributes over the hours of the journée from 5 h, whose bars detail their hour', () => {
    const state = timeState();
    render(<App state={state} />);
    const hours = chart(/^Répartition par heure : temps regardé/);
    const data = series(hours) as number[];
    expect(data).toHaveLength(24);
    // 3 000 s at a known hour: 20 h (1 800 s, position 15), 10 h (600 s), 23 h (600 s); 13 h: a gone video, 0 s.
    expect([data[15], data[5], data[18], data[8], data[0]]).toEqual([60, 20, 20, 0, 0]);
    hours.click(15);
    expect(detail(state)).toEqual([{ kind: 'hour', hour: 20 }]);
    hours.click(8);
    expect(detail(state)).toEqual([{ kind: 'hour', hour: 13 }]);
    state.closePanel();
    hours.click(0);
    expect(detail(state)).toBeNull();
  });

  it('averages each day of the week over the period, every viewing included, and details it', async () => {
    const state = timeState();
    render(<App state={state} />);
    fireEvent.click(within(card('Sur la journée et sur la semaine')).getByRole('button', { name: 'Vidéos' }));
    const weekdays = await waitFor(() => chart(/^Répartition par jour de la semaine : vidéos/));
    // 1 001 days in the history: 143 of each day. Tuesdays: four viewings, the hourless one included.
    expect(series(weekdays)).toEqual(
      [1 / 143, 4 / 143, 0, 0, 0, 0, 1 / 143].map((v) => Math.round(v * 1000) / 1000),
    );
    weekdays.click(1);
    expect(detail(state)).toEqual([{ kind: 'weekday', weekday: 1 }]);
    state.closePanel();
    weekdays.click(2);
    expect(detail(state)).toBeNull();
  });

  it('maps hours × days of the week with the levels of the calendar; a cell details its day and hour', () => {
    const state = timeState();
    render(<App state={state} />);
    const map = chart(/^Carte heure × jour de la semaine/);
    const cells = series(map) as [number, number, number][];
    expect(cells).toHaveLength(7 * 24);
    // Tuesday (row 1) at 20 h (column 15): the most watched cell; Monday at 23 h, Sunday at 10 h: level 1.
    expect(cells[24 + 15]).toEqual([15, 1, 3]);
    expect(cells[18]).toEqual([18, 0, 1]);
    expect(cells[6 * 24 + 5]).toEqual([5, 6, 1]);
    expect(cells[0]).toEqual([0, 0, 0]);
    map.click(24 + 15);
    expect(detail(state)).toEqual([
      { kind: 'weekday', weekday: 1 },
      { kind: 'hour', hour: 20 },
    ]);
    state.closePanel();
    map.click(0);
    expect(detail(state)).toBeNull();
  });

  it('opens a night cell on the next calendar day', () => {
    expect(cellSlices(4, 1)).toEqual([
      { kind: 'weekday', weekday: 5 },
      { kind: 'hour', hour: 1 },
    ]);
    expect(cellSlices(6, 4)).toEqual([
      { kind: 'weekday', weekday: 0 },
      { kind: 'hour', hour: 4 },
    ]);
    expect(cellSlices(4, 5)).toEqual([
      { kind: 'weekday', weekday: 4 },
      { kind: 'hour', hour: 5 },
    ]);
  });

  it('gives the share of 24 h and of the activity range', async () => {
    const state = timeState();
    state.setFilters({ period: { kind: 'range', from: '2025-06-01', to: '2025-06-02' } });
    render(<App state={state} />);
    const share = card('Part de la journée');
    // Two days, 600 s each: 0,7 % of 24 h; two journées of a single 10-min viewing each.
    await waitFor(() =>
      expect([...share.querySelectorAll('.tile .v')].map((value) => value.textContent)).toEqual([
        '0,7 %',
        '10 min',
        '100 %',
      ]),
    );
    expect(within(share).getByText(/des journées dépassent 100 %/).textContent).toContain(
      '· 0 % des journées',
    );
  });

  it('counts the sessions, their durations, their typical start; the longest open their videos', () => {
    const state = timeState();
    render(<App state={state} />);
    const sessions = card('Séances');
    // Five viewings at a known hour, far apart: five sessions of one viewing.
    expect(within(sessions).getByText('5')).toBeTruthy();
    expect(within(sessions).getByText(/100 % d'un seul visionnage/)).toBeTruthy();
    // Starts at 20 h, 13 h, 10 h, 23 h 30 and 20 h: median 20 h, quartiles 13 h and 20 h.
    expect(within(sessions).getByText('20 h 00')).toBeTruthy();
    expect(within(sessions).getByText(/entre 13 h 00 et 20 h 00/)).toBeTruthy();
    const best = within(sessions).getByRole('button', { name: /20 min/ });
    expect(best.textContent).toBe('20 minmardi 1 juillet 2025, de 20 h 00 à 20 h 20 · 1 vidéo');
    fireEvent.click(best);
    const at = state.load.value.status === 'ready' ? state.load.value.data.dataset.viewings.at(-1)?.at : null;
    expect(detail(state)).toEqual([{ kind: 'session', from: at, to: at }]);
  });

  it('names the slices of hours', () => {
    const dataset = uiDataset();
    expect(sliceLabel({ kind: 'hour', hour: 0 }, dataset)).toBe('De 0 h à 1 h');
    expect(sliceLabel({ kind: 'hour', hour: 23 }, dataset)).toBe('De 23 h à 0 h');
    expect(sliceLabel({ kind: 'weekday', weekday: 0 }, dataset)).toBe('Les lundis');
    expect(sliceLabel({ kind: 'weekday', weekday: 6 }, dataset)).toBe('Les dimanches');
    const session = (from: string, to: string) => sliceLabel({ kind: 'session', from, to }, dataset);
    expect(session('2025-07-01T18:00:00.000Z', '2025-07-01T18:00:00.000Z')).toBe(
      'Séance du 01/07/2025 à 20:00',
    );
    expect(session('2025-07-01T18:00:00.000Z', '2025-07-01T19:10:00.000Z')).toBe(
      'Séance du 01/07/2025 à 20:00 (dernière vidéo ouverte à 21:10)',
    );
    expect(session('2025-07-01T21:50:00.000Z', '2025-07-01T22:10:00.000Z')).toBe(
      'Séance du 01/07/2025 à 23:50 (dernière vidéo ouverte le 02/07/2025 à 00:10)',
    );
    expect(
      entryLabel(
        {
          kind: 'detail',
          slices: [
            { kind: 'weekday', weekday: 5 },
            { kind: 'hour', hour: 1 },
          ],
        },
        dataset,
      ),
    ).toBe('Les samedis · De 1 h à 2 h');
  });
});
