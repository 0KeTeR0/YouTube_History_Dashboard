/**
 * Links between the state and the browser (D-22): the route follows the URL's fragment both ways (Back button,
 * reload), the theme goes to <html data-theme>, and the system's theme is followed.
 */
import { effect } from '@preact/signals';
import type { AppState } from './app-state.ts';
import { formatRoute, parseRoute } from './route.ts';

export function connectBrowser(state: AppState, view: Window): () => void {
  const onHash = () => {
    const next = parseRoute(view.location.hash);
    if (formatRoute(next) !== formatRoute(state.route.value)) state.route.value = next;
  };
  view.addEventListener('hashchange', onHash);

  // The first sync replaces the entry of the opened address (no extra step for the Back button).
  let first = true;
  const stopRoute = effect(() => {
    const hash = formatRoute(state.route.value);
    if (view.location.hash !== hash) {
      if (first) view.history.replaceState(null, '', hash);
      else view.location.hash = hash;
    }
    first = false;
  });

  const stopTheme = effect(() => {
    view.document.documentElement.dataset.theme = state.ui.value.theme;
  });

  const media = view.matchMedia?.('(prefers-color-scheme: dark)');
  const onMedia = () => {
    state.systemDark.value = media?.matches ?? false;
  };
  onMedia();
  media?.addEventListener('change', onMedia);

  return () => {
    view.removeEventListener('hashchange', onHash);
    media?.removeEventListener('change', onMedia);
    stopRoute();
    stopTheme();
  };
}
