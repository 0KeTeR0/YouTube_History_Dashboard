// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/preact';
import { afterEach, describe, expect, it } from 'vitest';
import { DATASET_URL } from '../src/core/dataset.ts';
import { App } from '../src/ui/App.tsx';
import { ErrorScreen } from '../src/ui/components/LoadScreens.tsx';
import { createAppState } from '../src/ui/state/app-state.ts';
import { type LoadError, loadDataset } from '../src/ui/state/load.ts';
import { uiDataset } from './fixtures/ui.tsx';

afterEach(cleanup);

/** Loading of the dataset: one result per failure, one screen per result (P1). */
const respond = (status: number, body: string) => async (url: string) => {
  expect(url).toBe(DATASET_URL);
  return new Response(body, { status });
};

describe('loading the dataset', () => {
  it('validates and prepares a dataset', async () => {
    const dataset = uiDataset();
    const result = await loadDataset(respond(200, JSON.stringify(dataset)));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.prepared.viewingCount).toBe(dataset.viewings.length);
    expect(result.data.search.videoTitles).toHaveLength(dataset.videos.length);
    expect(result.data.timings.bytes).toBeGreaterThan(0);
  });

  it.each<[string, () => Promise<Response>, LoadError['code']]>([
    ['a missing dataset', async () => new Response('', { status: 404 }), 'missing'],
    ['a server error', async () => new Response('', { status: 500 }), 'http'],
    [
      'an unreachable server',
      async () => {
        throw new TypeError('Failed to fetch');
      },
      'network',
    ],
    ['a truncated file', async () => new Response('{"format":', { status: 200 }), 'not_json'],
    ['another JSON', async () => new Response('{"hello":1}', { status: 200 }), 'not_a_dataset'],
    [
      'another version',
      async () => new Response(JSON.stringify({ ...uiDataset(), version: 99 }), { status: 200 }),
      'unsupported_version',
    ],
    [
      'an invalid dataset',
      async () => new Response(JSON.stringify({ ...uiDataset(), viewings: [{ video: 0 }] }), { status: 200 }),
      'invalid',
    ],
  ])('reports %s', async (_, fetchFn, code) => {
    const result = await loadDataset(fetchFn);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe(code);
  });
});

describe('screens of the loading', () => {
  const cases: [LoadError, string, string][] = [
    [{ code: 'missing' }, 'Pas encore de données', 'npm run ingest'],
    [{ code: 'network', message: 'Failed to fetch' }, 'Serveur local injoignable', 'npm start'],
    [{ code: 'http', status: 500 }, 'Le serveur local a répondu 500', 'npm start'],
    [{ code: 'not_json', message: 'Not a JSON document' }, 'Dataset illisible', 'npm run ingest -- --force'],
    [
      { code: 'not_a_dataset', message: 'Not a YT-HD dataset' },
      "Ce n'est pas un dataset",
      'npm run ingest -- --force',
    ],
    [
      { code: 'unsupported_version', message: 'Dataset version 99' },
      "Dataset d'une autre version",
      'npm run ingest',
    ],
    [
      { code: 'invalid', message: 'viewings.0.day: required' },
      'Dataset invalide',
      'npm run ingest -- --force',
    ],
  ];

  it.each(cases)('shows a screen for %o', (error, title, command) => {
    const { container } = render(<ErrorScreen error={error} />);
    expect(screen.getByRole('alert').dataset.code).toBe(error.code);
    expect(screen.getByRole('heading').textContent).toContain(title);
    expect(container.querySelector('pre')?.textContent).toBe(command);
    if ('message' in error) expect(container.textContent).toContain(error.message);
  });

  it('shows the loading state, then the error, in the application', async () => {
    const state = createAppState({ storage: null });
    render(<App state={state} />);
    expect(screen.getByRole('heading').textContent).toContain('Chargement');
    state.load.value = { status: 'error', error: { code: 'missing' } };
    expect((await screen.findByRole('alert')).dataset.code).toBe('missing');
  });
});
