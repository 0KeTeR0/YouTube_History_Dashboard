/**
 * Helpers of the component tests (D-24): a synthetic dataset through the real normalisation, an application
 * state already loaded with it, and a render inside the state's context. Invented ids and names only (D-25).
 */
import { render } from '@testing-library/preact';
import type { ComponentChildren } from 'preact';
import type { Dataset } from '../../src/core/dataset.ts';
import { prepareDataset } from '../../src/core/query/index.ts';
import { searchIndex } from '../../src/ui/lists/search.ts';
import { type AppState, type AppStateOptions, createAppState } from '../../src/ui/state/app-state.ts';
import { AppStateContext } from '../../src/ui/state/context.ts';
import { channel, observation, video, watch } from './backup.ts';
import { datasetFrom } from './dataset.ts';

export const TODAY = '2025-07-02';

/**
 * Channel 1 ("Chaîne 1"): video 1 (10 min) watched on 2024-03-12 and 2025-06-01, its bar 50 % read on
 * 2025-06-01 (it belongs to the second viewing, D-17); video 2 (10 min) watched on 2025-06-02, bar 90 %.
 * Channel 2: video 3 (10 min) known by its day 2025-06-03, bar 30 %; video 5 (20 min) on 2025-07-01, no bar.
 * Video 4: gone, watched on 2024-12-31.
 */
export function uiDataset(): Dataset {
  return datasetFrom({
    channels: [channel(1), channel(2)],
    videos: [
      video(1, 1),
      video(2, 1),
      video(3, 2),
      video(4, null),
      video(5, 2, { durationS: 1200, title: 'Une autre vidéo', publishedAt: '2025-06-30T10:00:00.000Z' }),
    ],
    watchEvents: [
      watch(1, '2024-03-12T19:00:00.000Z'),
      watch(1, '2025-06-01T08:00:00.000Z'),
      watch(2, '2025-06-02T21:30:00.000Z'),
      watch(3, '2025-06-03'),
      watch(4, '2024-12-31T12:00:00.000Z'),
      watch(5, '2025-07-01T18:00:00.000Z'),
    ],
    progressObservations: [
      observation(1, '2025-06-01T09:00:00.000Z', 50),
      observation(2, '2025-06-02T22:00:00.000Z', 90),
      observation(3, '2025-06-03T20:00:00.000Z', 30),
    ],
  });
}

/** An application state whose dataset is loaded. */
export function loadedState(options: AppStateOptions & { dataset?: Dataset } = {}): AppState {
  const { dataset: given, ...rest } = options;
  const state = createAppState({ storage: null, today: TODAY, ...rest });
  const dataset = given ?? uiDataset();
  state.load.value = {
    status: 'ready',
    data: {
      dataset,
      prepared: prepareDataset(dataset),
      search: searchIndex(dataset),
      timings: { fetchMs: 0, decodeMs: 0, prepareMs: 0, bytes: 0 },
    },
  };
  return state;
}

export function renderWith(state: AppState, node: ComponentChildren) {
  return render(<AppStateContext.Provider value={state}>{node}</AppStateContext.Provider>);
}

/** A Storage in memory. */
export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const values = new Map(Object.entries(initial));
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key) => values.get(key) ?? null,
    key: (index) => [...values.keys()][index] ?? null,
    removeItem: (key) => {
      values.delete(key);
    },
    setItem: (key, value) => {
      values.set(key, String(value));
    },
  };
}
