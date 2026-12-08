// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/preact';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Slice } from '../src/core/query/index.ts';
import { App } from '../src/ui/App.tsx';
import { activePills } from '../src/ui/components/pills.ts';
import { classLabel, sliceLabel } from '../src/ui/labels.ts';
import type { AppState } from '../src/ui/state/app-state.ts';
import { channelId, videoId } from './fixtures/backup.ts';
import { type FakeChart, instances } from './fixtures/echarts-fake.ts';
import { p4Dataset } from './fixtures/p4.ts';
import { loadedState } from './fixtures/ui.tsx';

vi.mock('echarts/core', () => import('./fixtures/echarts-fake.ts'));

beforeEach(() => {
  instances.length = 0;
});
afterEach(cleanup);

/** The pages "Les chaînes" and "Les vidéos" (P4) on the dataset of fixtures/p4.ts. */
const dataset = p4Dataset();
const pageState = (page: 'channels' | 'videos') =>
  loadedState({ dataset, hash: `#/${page}`, today: '2026-12-07' });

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

const card = (title: string) => screen.getByRole('heading', { name: title }).parentElement as HTMLElement;
const cardTop = (title: string) =>
  screen.getByRole('heading', { name: title }).closest('.card') as HTMLElement;

describe('the channels page (catalogue §5)', () => {
  it('counts the channels with at least n videos; a row filters the full list', async () => {
    const state = pageState('channels');
    render(<App state={state} />);
    const counts = card('Combien de chaînes ?');
    const rows = within(counts).getAllByRole('row');
    // n = 1: 4 channels, 100 %, 3 with more than one video.
    expect(rows[1]?.textContent).toBe('14100 %3');
    fireEvent.click(rows[2] as HTMLElement);
    const list = cardTop('Toutes les chaînes');
    await waitFor(() => expect(within(list).getByText('3 sur 4 chaînes')).toBeTruthy());
    expect((within(list).getByRole('spinbutton') as HTMLInputElement).value).toBe('2');
  });

  it('gives the most watched channel of each year; a click details it in that year', () => {
    const state = pageState('channels');
    render(<App state={state} />);
    const table = card('Chaîne la plus regardée, année par année');
    const rows = within(table).getAllByRole('row');
    expect(rows.map((row) => row.firstChild?.textContent)).toEqual(['Année', '2021', '2022', '2023', '2024']);
    // 2022: channel 2 by watched time, channel 1 by videos.
    const [byWatched, byVideos] = within(rows[2] as HTMLElement).getAllByRole('button');
    expect(byWatched?.textContent).toContain('Chaîne 2');
    expect(byVideos?.textContent).toContain('Chaîne 1');
    fireEvent.click(byVideos as HTMLElement);
    expect(detail(state)).toEqual([
      { kind: 'channel', channelId: channelId(1) },
      { kind: 'year', year: 2022 },
    ]);
  });

  it('counts the discoveries by year; a bar details the channels discovered that year (D-61)', () => {
    const state = pageState('channels');
    render(<App state={state} />);
    const bars = chart(/^Chaînes découvertes par année/);
    expect(series(bars)).toEqual([1, 2, 0, 1, 0, 0]);
    bars.click(1);
    expect(detail(state)).toEqual([{ kind: 'discovered', from: '2022-01-01', to: '2022-12-31' }]);
    bars.click(2);
    // No channel discovered in 2023: nothing to detail.
    expect(detail(state)).toEqual([{ kind: 'discovered', from: '2022-01-01', to: '2022-12-31' }]);
    expect(card('Chaînes découvertes').textContent).toContain('Découvertes dans la période4');
  });

  it('keeps discoveries in their year when a period is chosen', async () => {
    const state = pageState('channels');
    render(<App state={state} />);
    state.setFilters({ period: { kind: 'year', year: 2023 } });
    await waitFor(() => expect(series(chart(/^Chaînes découvertes par année/))).toEqual([0]));
  });

  it('follows the longest from their discovery', () => {
    render(<App state={pageState('channels')} />);
    const followed = card('Suivies depuis le plus longtemps');
    expect(followed.textContent).toContain('1 an et 8 mois');
    expect(followed.textContent).toContain("découverte le 10/05/2022, vue jusqu'au 02/02/2024");
  });

  it('applies the retention thresholds of the settings, with their pill (D-62)', async () => {
    const state = pageState('channels');
    render(<App state={state} />);
    const retention = () => cardTop('Rétention');
    // 10 bars by default: no channel counted.
    expect(retention().textContent).toContain("Aucune chaîne n'a 10 barres dans la période");
    expect(series(chart(/^Rétention/), 1)).toEqual([]);
    state.setRetention({ minBars: 2 });
    await waitFor(() => expect(retention().textContent).toContain('Je finis1'));
    expect(retention().textContent).toContain("J'abandonne1");
    // Points: bars × completion rounded as shown; channel 3 (one bar) is drawn faint.
    expect(series(chart(/^Rétention/), 1)).toEqual([
      [2, 90],
      [2, 25],
    ]);
    expect(series(chart(/^Rétention/), 0)).toEqual([[1, 60]]);
    chart(/^Rétention/).click(1, 1);
    expect(detail(state)).toEqual([{ kind: 'channel', channelId: channelId(2) }]);
    const pill = screen.getByRole('button', { name: /^Rétention ≥ 90 % \/ ≤ 35 %, 2 barres/ });
    fireEvent.click(pill);
    await waitFor(() => expect(state.retention.value.minBars).toBe(10));
  });

  it('offers the retention thresholds in the advanced settings', async () => {
    const state = pageState('channels');
    render(<App state={state} />);
    const slider = screen.getByRole('slider', { name: 'Barres minimales' });
    fireEvent.input(slider, { target: { value: '0' } });
    await waitFor(() => expect(state.retention.value.minBars).toBe(1));
    expect(activePills(state.watchTime.value, state.filters.value, state.retention.value).at(-1)?.id).toBe(
      'retention',
    );
  });

  it('gives the concentration by year; a bar details the year', () => {
    const state = pageState('channels');
    render(<App state={state} />);
    const bars = chart(/^Concentration/);
    expect(series(bars)).toHaveLength(4);
    expect(series(bars)[0]).toBe(100);
    bars.click(3);
    expect(detail(state)).toEqual([{ kind: 'year', year: 2024 }]);
  });
});

describe('the videos page (catalogue §7)', () => {
  it('lists the videos watched again and the first video of the period; a click opens the card', () => {
    const state = pageState('videos');
    render(<App state={state} />);
    const again = card('Les plus revues');
    const buttons = within(again).getAllByRole('button');
    expect(buttons[0]?.textContent).toContain('Vidéo 1');
    expect(buttons[0]?.textContent).toContain('3 visionnages');
    expect(again.textContent).toContain('Première vidéo vue de la période');
    expect(again.textContent).toContain('vendredi 31 décembre 2021 à 13 h 00');
    fireEvent.click(buttons[0] as HTMLElement);
    expect(state.route.value.panel.at(-1)).toEqual({ kind: 'video', videoId: videoId(1) });
  });

  it('gives the extremes under the cap and opens the videos over it (D-65)', () => {
    const state = pageState('videos');
    render(<App state={state} />);
    const extremes = card('Extrêmes');
    expect(extremes.textContent).toContain('Les plus longues (3 h au plus)');
    // Shortest: two videos of 30 s, then one of 5 min, then two of the four of 10 min.
    expect(extremes.textContent).toContain('+ 2 autres à égalité (10:00)');
    fireEvent.click(within(extremes).getByRole('button', { name: /vidéo écartée/ }));
    expect(detail(state)).toEqual([{ kind: 'duration', min: 10_800, max: null }]);
  });

  it('distributes the durations; a bar or a cell details its class', () => {
    const state = pageState('videos');
    render(<App state={state} />);
    const bars = chart(/^Durée des vidéos regardées : visionnages/);
    // Shares of the 12 viewings of known duration.
    expect(series(bars)).toEqual([16.7, 0, 66.7, 0, 8.3, 0, 0, 0, 8.3]);
    bars.click(8);
    expect(detail(state)).toEqual([{ kind: 'duration', min: 10_800, max: null }]);
    const map = chart(/^Durée des vidéos regardées par année/);
    // Row 2024 (fourth year), class "more than 3 h" (ninth column).
    map.click(3 * 9 + 8);
    expect(detail(state)).toEqual([
      { kind: 'year', year: 2024 },
      { kind: 'duration', min: 10_800, max: null },
    ]);
    expect(cardTop('Durée des vidéos regardées').textContent).toContain(
      '1 visionnage de durée inconnue (vidéos disparues), non compté',
    );
  });

  it('distributes the ages, the viewing before the publication in its own class', () => {
    const state = pageState('videos');
    render(<App state={state} />);
    const bars = chart(/^Âge des vidéos au visionnage : visionnages/);
    bars.click(0);
    expect(detail(state)).toEqual([{ kind: 'age', min: null, max: -1 }]);
  });

  it('distributes the bars, "10 %" from 0 to 10 %', () => {
    const state = pageState('videos');
    render(<App state={state} />);
    const bars = chart(/^Répartition de la barre/);
    expect(series(bars)).toEqual([16.7, 16.7, 16.7, 0, 0, 16.7, 0, 0, 33.3, 0]);
    bars.click(0);
    expect(detail(state)).toEqual([{ kind: 'bar', min: null, max: 10 }]);
    expect(cardTop('Complétion des visionnages').textContent).toContain(
      '7 visionnages sans barre, non comptés',
    );
  });
});

describe('labels of the new slices and classes', () => {
  it('names the slices of duration, age, bar and discovery', () => {
    expect(sliceLabel({ kind: 'duration', min: null, max: 60 }, dataset)).toBe('Vidéos de 1 min ou moins');
    expect(sliceLabel({ kind: 'duration', min: 600, max: 900 }, dataset)).toBe('Vidéos de 10 à 15 min');
    expect(sliceLabel({ kind: 'duration', min: 1800, max: 3600 }, dataset)).toBe('Vidéos de 30 min à 1 h');
    expect(sliceLabel({ kind: 'duration', min: 10_800, max: null }, dataset)).toBe('Vidéos de plus de 3 h');
    expect(sliceLabel({ kind: 'age', min: null, max: -1 }, dataset)).toBe(
      'Vues avant leur date de publication',
    );
    expect(sliceLabel({ kind: 'age', min: 3, max: 7 }, dataset)).toBe(
      'Vues 3 à 7 jours après leur publication',
    );
    expect(sliceLabel({ kind: 'age', min: 4, max: 9 }, dataset)).toBe(
      'Vues 4 à 9 jours après leur publication',
    );
    expect(sliceLabel({ kind: 'bar', min: null, max: 10 }, dataset)).toBe('Barre de 0 à 10 %');
    expect(sliceLabel({ kind: 'discovered', from: '2022-01-01', to: '2022-12-31' }, dataset)).toBe(
      'Chaînes découvertes en 2022',
    );
    expect(sliceLabel({ kind: 'discovered', from: '2021-12-31', to: '2021-12-31' }, dataset)).toBe(
      'Chaînes découvertes le 31/12/2021',
    );
  });

  it('names the classes on the axes', () => {
    expect([0, 1, 3, 6, 7, 8].map((index) => classLabel('duration', index))).toEqual([
      '≤ 1 min',
      '1–4 min',
      '10–15 min',
      '30 min – 1 h',
      '1–3 h',
      '> 3 h',
    ]);
    expect(classLabel('age', 0)).toBe('avant');
    expect(classLabel('bar', 0)).toBe('0–10 %');
    expect(classLabel('bar', 9)).toBe('90–100 %');
  });
});
