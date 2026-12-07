import { render } from 'preact';
import { App } from './App.tsx';
import { createAppState } from './state/app-state.ts';
import { connectBrowser } from './state/browser.ts';
import { loadDataset } from './state/load.ts';
import './styles.css';

const root = document.getElementById('app');
if (root === null) throw new Error('#app element missing from index.html');

const state = createAppState({
  storage: window.localStorage,
  hash: window.location.hash,
  onUpdateMeasured: (ms) =>
    console.debug(`[YoHiDa] réglage changé : page redessinée en ${Math.round(ms)} ms`),
});
connectBrowser(state, window);
render(<App state={state} />, root);

loadDataset().then((result) => {
  if (!result.ok) {
    state.load.value = { status: 'error', error: result.error };
    return;
  }
  const { timings } = result.data;
  console.info(
    `[YoHiDa] dataset : ${(timings.bytes / 1e6).toFixed(1)} Mo reçus en ${Math.round(timings.fetchMs)} ms, validés en ${Math.round(timings.decodeMs)} ms, préparés en ${Math.round(timings.prepareMs)} ms`,
  );
  state.load.value = { status: 'ready', data: result.data };
});
