import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { AppState } from './app-state.ts';
import type { LoadedData } from './load.ts';

export const AppStateContext = createContext<AppState | null>(null);

export function useAppState(): AppState {
  const state = useContext(AppStateContext);
  if (state === null) throw new Error('AppStateContext missing');
  return state;
}

/** The loaded data; components under the shell are only rendered once it is ready. */
export function useData(): LoadedData {
  const data = useAppState().data.value;
  if (data === null) throw new Error('Dataset not loaded');
  return data;
}
