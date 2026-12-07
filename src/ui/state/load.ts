/**
 * Loading of the dataset (docs/01-ARCHITECTURE.md §2.2, §6.2): fetched from the local server (D-20), validated
 * by `decodeDataset` (the same schema as the preparation's), then prepared once for the query layer. Every
 * failure has its own code, and the interface a screen for each one.
 */
import {
  DATASET_URL,
  type Dataset,
  DatasetError,
  type DatasetErrorCode,
  decodeDataset,
} from '../../core/dataset.ts';
import { type PreparedDataset, prepareDataset } from '../../core/query/index.ts';
import { type SearchIndex, searchIndex } from '../lists/search.ts';

export type LoadError =
  /** The server has no dataset (404): the preparation never ran. */
  | { code: 'missing' }
  /** The server could not be reached. */
  | { code: 'network'; message: string }
  /** Any other answer of the server. */
  | { code: 'http'; status: number }
  /** The file is there but is not a valid dataset (DatasetError). */
  | { code: DatasetErrorCode; message: string };

export type LoadTimings = { fetchMs: number; decodeMs: number; prepareMs: number; bytes: number };

export type LoadedData = {
  dataset: Dataset;
  prepared: PreparedDataset;
  search: SearchIndex;
  timings: LoadTimings;
};

export type LoadResult = { ok: true; data: LoadedData } | { ok: false; error: LoadError };

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export async function loadDataset(
  fetchFn: Fetch = (url, init) => fetch(url, init),
  now: () => number = () => performance.now(),
): Promise<LoadResult> {
  const start = now();
  let text: string;
  try {
    const response = await fetchFn(DATASET_URL, { cache: 'no-store' });
    if (response.status === 404) return { ok: false, error: { code: 'missing' } };
    if (!response.ok) return { ok: false, error: { code: 'http', status: response.status } };
    text = await response.text();
  } catch (error) {
    return {
      ok: false,
      error: { code: 'network', message: error instanceof Error ? error.message : String(error) },
    };
  }
  const fetched = now();
  let dataset: Dataset;
  try {
    dataset = decodeDataset(text);
  } catch (error) {
    if (error instanceof DatasetError)
      return { ok: false, error: { code: error.code, message: error.message } };
    throw error;
  }
  const decoded = now();
  const prepared = prepareDataset(dataset);
  const search = searchIndex(dataset);
  const done = now();
  return {
    ok: true,
    data: {
      dataset,
      prepared,
      search,
      timings: {
        fetchMs: fetched - start,
        decodeMs: decoded - fetched,
        prepareMs: done - decoded,
        bytes: text.length,
      },
    },
  };
}
