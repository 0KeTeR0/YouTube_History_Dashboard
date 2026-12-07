import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS,
  readStoredSettings,
  SETTINGS_STORAGE_KEY,
  type Settings,
  storedSettingsText,
} from '../src/core/settings.ts';
import { createAppState } from '../src/ui/state/app-state.ts';
import { memoryStorage } from './fixtures/ui.tsx';

/** Settings in the localStorage (docs/01-ARCHITECTURE.md §6.3): tolerant reading, strict writing. */
const custom: Settings = {
  watchTime: { method: 'bar', noBar: 'none', capS: 21_600 },
  filters: {
    period: { kind: 'range', from: '2024-01-01', to: '2024-06-30' },
    minWatchedS: 120,
    durationS: { min: 300, max: null },
    includeGone: false,
  },
  ui: { theme: 'dark' },
};

describe('reading the stored settings', () => {
  it('gives the defaults when nothing is stored', () => {
    expect(readStoredSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.ui).toEqual({ theme: 'system' });
  });

  it('reads back what was written', () => {
    expect(readStoredSettings(storedSettingsText(custom))).toEqual(custom);
  });

  it.each([
    ['broken JSON', '{"version":1,'],
    ['not an object', '[1, 2]'],
    ['a string', '"hello"'],
    ['an unknown version', JSON.stringify({ ...custom, version: 2 })],
    ['no version', JSON.stringify({ watchTime: custom.watchTime })],
  ])('gives the defaults for %s', (_, text) => {
    expect(readStoredSettings(text)).toEqual(DEFAULT_SETTINGS);
  });

  it('falls back section by section: an invalid section takes its defaults, the others stay', () => {
    const text = JSON.stringify({
      version: 1,
      watchTime: { method: 'bar', noBar: 'none', capS: 5 },
      filters: custom.filters,
      ui: { theme: 'sepia' },
    });
    expect(readStoredSettings(text)).toEqual({
      watchTime: DEFAULT_SETTINGS.watchTime,
      filters: custom.filters,
      ui: DEFAULT_SETTINGS.ui,
    });
  });

  it.each([
    ['a period range backwards', { period: { kind: 'range', from: '2024-06-30', to: '2024-01-01' } }],
    ['a negative minimum', { minWatchedS: -1 }],
    ['durations min above max', { durationS: { min: 600, max: 60 } }],
    ['an unknown period', { period: { kind: 'decade' } }],
  ])('refuses %s (the filters fall back to their defaults)', (_, filters) => {
    const text = JSON.stringify({ version: 1, filters, ui: custom.ui });
    const read = readStoredSettings(text);
    expect(read.filters).toEqual(DEFAULT_SETTINGS.filters);
    expect(read.ui).toEqual(custom.ui);
  });

  it('fills a missing field of a section with its default', () => {
    const text = JSON.stringify({ version: 1, watchTime: { method: 'bar' } });
    expect(readStoredSettings(text).watchTime).toEqual({ ...DEFAULT_SETTINGS.watchTime, method: 'bar' });
  });
});

describe('writing the settings', () => {
  it('writes a versioned envelope', () => {
    expect(JSON.parse(storedSettingsText(custom))).toEqual({ version: 1, ...custom });
  });

  it('refuses an invalid value instead of storing it', () => {
    const invalid = { ...custom, watchTime: { ...custom.watchTime, capS: 1 } };
    expect(() => storedSettingsText(invalid)).toThrow();
  });
});

describe('settings in the application state', () => {
  it('starts from the stored settings and stores every change', () => {
    const storage = memoryStorage({ [SETTINGS_STORAGE_KEY]: storedSettingsText(custom) });
    const state = createAppState({ storage, today: '2025-07-02' });
    expect(state.filters.value).toEqual(custom.filters);
    expect(state.setFilters({ minWatchedS: 600 })).toBe(true);
    expect(readStoredSettings(storage.getItem(SETTINGS_STORAGE_KEY)).filters.minWatchedS).toBe(600);
    state.setTheme('light');
    expect(readStoredSettings(storage.getItem(SETTINGS_STORAGE_KEY)).ui.theme).toBe('light');
    state.dispose();
  });

  it('refuses an invalid change and keeps the current value', () => {
    const state = createAppState({ storage: null });
    expect(state.setFilters({ minWatchedS: -5 })).toBe(false);
    expect(state.setWatchTime({ capS: 10 })).toBe(false);
    expect(state.filters.value).toEqual(DEFAULT_SETTINGS.filters);
    expect(state.watchTime.value).toEqual(DEFAULT_SETTINGS.watchTime);
  });

  it('survives a storage that refuses to write', () => {
    const storage = memoryStorage();
    storage.setItem = () => {
      throw new Error('QuotaExceededError');
    };
    const state = createAppState({ storage });
    expect(state.setFilters({ includeGone: false })).toBe(true);
    expect(state.filters.value.includeGone).toBe(false);
  });

  it('resets the watched time and the filters, not the display', () => {
    const state = createAppState({ storage: null });
    state.setTheme('dark');
    state.setFilters({ includeGone: false, minWatchedS: 60 });
    state.setWatchTime({ method: 'bar' });
    state.resetAll();
    expect(state.filters.value).toEqual(DEFAULT_SETTINGS.filters);
    expect(state.watchTime.value).toEqual(DEFAULT_SETTINGS.watchTime);
    expect(state.ui.value.theme).toBe('dark');
  });
});
