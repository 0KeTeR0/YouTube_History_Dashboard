/**
 * State of the interface (docs/01-ARCHITECTURE.md §2.2, D-22): signals for the dataset, the settings (watched
 * time, global filters, display), the route and the selection, which the query layer derives once per change
 * (§2.3). The watched time and the filtered selection are two computed values, so that a filter does not
 * recompute the watched time (D-46). The badges of the channels are a third, computed once per dataset and
 * settings, never per row nor per figure, and that no filter recomputes (D-66). Settings are persisted in the
 * `localStorage` (§6.3).
 *
 * Created by a factory (not module globals): each test builds its own state.
 */
import { batch, computed, effect, signal } from '@preact/signals';
import {
  allViewings,
  channelBadges,
  computeWatched,
  discoveryPaths,
  periodRange,
  selectViewings,
} from '../../core/query/index.ts';
import {
  type BadgeSettings,
  BadgeSettingsSchema,
  DEFAULT_BADGES,
  DEFAULT_FILTERS,
  DEFAULT_RETENTION,
  DEFAULT_WATCH_TIME,
  type Filters,
  FiltersSchema,
  type RetentionSettings,
  RetentionSettingsSchema,
  readStoredSettings,
  SETTINGS_STORAGE_KEY,
  storedSettingsText,
  type Theme,
  type WatchTimeSettings,
  WatchTimeSettingsSchema,
} from '../../core/settings.ts';
import { localDay, TIME_ZONE } from '../../core/time.ts';
import type { LoadError, LoadedData } from './load.ts';
import { type PageId, type PanelEntry, parseRoute, type Route } from './route.ts';

export type LoadState =
  | { status: 'loading' }
  | { status: 'error'; error: LoadError }
  | { status: 'ready'; data: LoadedData };

type SettingsStorage = Pick<Storage, 'getItem' | 'setItem'>;

export type AppStateOptions = {
  /** Where the settings are kept (null: not kept, e.g. in tests). */
  storage?: SettingsStorage | null;
  /** Initial fragment of the URL. */
  hash?: string;
  /** Local day (Europe/Paris) for the period "12 derniers mois"; defaults to now. */
  today?: string;
  /** Whether the system asks for a dark theme. */
  systemDark?: boolean;
  /** Called with the duration of each change of settings until the page is redrawn (01 §2.3: < 200 ms). */
  onUpdateMeasured?: (ms: number) => void;
};

const EMPTY_WATCHED = new Float64Array(0);
const EMPTY_SELECTION = new Uint32Array(0);

function readStorage(storage: SettingsStorage | null): string | null {
  try {
    return storage?.getItem(SETTINGS_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** Calls `done` with the time from now until two frames later: recomputed, rendered, charts drawn. */
function measureUntilRedrawn(done: (ms: number) => void) {
  if (typeof requestAnimationFrame !== 'function') return;
  const start = performance.now();
  requestAnimationFrame(() =>
    setTimeout(() => requestAnimationFrame(() => setTimeout(() => done(performance.now() - start)))),
  );
}

export function createAppState(options: AppStateOptions = {}) {
  const storage = options.storage ?? null;
  const stored = readStoredSettings(readStorage(storage));

  const watchTime = signal<WatchTimeSettings>(stored.watchTime);
  const filters = signal<Filters>(stored.filters);
  const ui = signal(stored.ui);
  /** Thresholds of the retention of the channels (D-62). */
  const retention = signal<RetentionSettings>(stored.retention);
  /** Thresholds of the badges of the channels (D-66 to D-69). */
  const badgeSettings = signal<BadgeSettings>(stored.badges);
  const systemDark = signal(options.systemDark ?? false);
  const load = signal<LoadState>({ status: 'loading' });
  const today = signal(options.today ?? localDay(Date.now(), TIME_ZONE));
  const route = signal<Route>(parseRoute(options.hash ?? ''));

  const data = computed(() => (load.value.status === 'ready' ? load.value.data : null));
  /** Watched seconds of every viewing (depends on the watched-time settings only). */
  const watched = computed(() => {
    const loaded = data.value;
    return loaded === null ? EMPTY_WATCHED : computeWatched(loaded.prepared, watchTime.value);
  });
  /** Indices of the viewings kept by the global filters. */
  const selection = computed(() => {
    const loaded = data.value;
    return loaded === null
      ? EMPTY_SELECTION
      : selectViewings(loaded.prepared, watched.value, filters.value, today.value);
  });
  /**
   * Badges of the channels: the whole history, whatever the filters (D-66); depends on the dataset, the watched
   * time (❤ by watched time), the badge and the retention settings only.
   */
  const badges = computed(() => {
    const loaded = data.value;
    return loaded === null
      ? null
      : channelBadges(loaded.prepared, watched.value, badgeSettings.value, retention.value);
  });
  /** Days of the period within the history (D-50). */
  const range = computed(() => {
    const loaded = data.value;
    return loaded === null ? null : periodRange(loaded.prepared, filters.value.period, today.value);
  });
  /**
   * How the channels discovered in the period were discovered, in the sessions of the selection (D-69); lazy:
   * computed only when a figure or a slice reads it.
   */
  const paths = computed(() => {
    const loaded = data.value;
    return loaded === null
      ? null
      : discoveryPaths(loaded.prepared, selection.value, watched.value, range.value);
  });
  /** The same over every viewing: the story of a channel tells its whole relationship (D-70). Lazy too. */
  const wholePaths = computed(() => {
    const loaded = data.value;
    return loaded === null
      ? null
      : discoveryPaths(loaded.prepared, allViewings(loaded.prepared), watched.value, null);
  });
  /** Theme actually shown. */
  const theme = computed<'light' | 'dark'>(() =>
    ui.value.theme === 'system' ? (systemDark.value ? 'dark' : 'light') : ui.value.theme,
  );

  const stopPersisting = effect(() => {
    const text = storedSettingsText({
      watchTime: watchTime.value,
      filters: filters.value,
      ui: ui.value,
      retention: retention.value,
      badges: badgeSettings.value,
    });
    try {
      storage?.setItem(SETTINGS_STORAGE_KEY, text);
    } catch {
      // Storage full or refused: the settings still apply to this page.
    }
  });

  const measured = () => {
    const report = options.onUpdateMeasured;
    if (report !== undefined) measureUntilRedrawn(report);
  };

  /** Applies a change of the watched-time settings; false (nothing changed) when the result is invalid. */
  function setWatchTime(patch: Partial<WatchTimeSettings>): boolean {
    const parsed = WatchTimeSettingsSchema.safeParse({ ...watchTime.value, ...patch });
    if (!parsed.success) return false;
    measured();
    watchTime.value = parsed.data;
    return true;
  }

  /** Applies a change of the global filters; false (nothing changed) when the result is invalid. */
  function setFilters(patch: Partial<Filters>): boolean {
    const parsed = FiltersSchema.safeParse({ ...filters.value, ...patch });
    if (!parsed.success) return false;
    measured();
    filters.value = parsed.data;
    return true;
  }

  /** Applies a change of the retention thresholds; false (nothing changed) when the result is invalid. */
  function setRetention(patch: Partial<RetentionSettings>): boolean {
    const parsed = RetentionSettingsSchema.safeParse({ ...retention.value, ...patch });
    if (!parsed.success) return false;
    measured();
    retention.value = parsed.data;
    return true;
  }

  /** Applies a change of the badge thresholds; false (nothing changed) when the result is invalid. */
  function setBadges(patch: Partial<BadgeSettings>): boolean {
    const parsed = BadgeSettingsSchema.safeParse({ ...badgeSettings.value, ...patch });
    if (!parsed.success) return false;
    measured();
    badgeSettings.value = parsed.data;
    return true;
  }

  /** Back to the default watched time, retention and badges, and no filter (the display is kept). */
  function resetAll() {
    measured();
    batch(() => {
      watchTime.value = DEFAULT_WATCH_TIME;
      filters.value = DEFAULT_FILTERS;
      retention.value = DEFAULT_RETENTION;
      badgeSettings.value = DEFAULT_BADGES;
    });
  }

  function setTheme(next: Theme) {
    ui.value = { ...ui.value, theme: next };
  }

  const setPanel = (panel: PanelEntry[]) => {
    route.value = { page: route.value.page, panel };
  };

  return {
    watchTime,
    filters,
    ui,
    retention,
    badgeSettings,
    systemDark,
    load,
    today,
    route,
    data,
    watched,
    selection,
    badges,
    range,
    paths,
    wholePaths,
    theme,
    setWatchTime,
    setFilters,
    setRetention,
    setBadges,
    resetAll,
    setTheme,
    /** Goes to a page; the side panel closes. */
    goTo: (page: PageId) => {
      route.value = { page, panel: [] };
    },
    /** Opens the side panel on this entry alone (a click in a page). */
    openPanel: (entry: PanelEntry) => setPanel([entry]),
    /** Stacks an entry on the side panel (a click inside the panel). */
    pushPanel: (entry: PanelEntry) => setPanel([...route.value.panel, entry]),
    /** Back to the previous entry of the side panel. */
    popPanel: () => setPanel(route.value.panel.slice(0, -1)),
    closePanel: () => setPanel([]),
    dispose: () => stopPersisting(),
  };
}

export type AppState = ReturnType<typeof createAppState>;
