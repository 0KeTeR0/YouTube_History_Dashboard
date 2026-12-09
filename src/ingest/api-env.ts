/**
 * The Data API settings of `.env` (docs/01-ARCHITECTURE.md §5.2, §5.3, D-29): `YOUTUBE_API_KEY` and the
 * optional `YOUTUBE_API_BUDGET`. Read by `util.parseEnv`, never put into `process.env`: the key stays in the
 * value returned here, out of reach of Vite and of any child process (D-77). Node only. No message ever
 * contains the key.
 */
import { existsSync, readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { ApiKeySchema, DATA_API_DAILY_QUOTA } from './data-api.ts';

/** Default budget per quota day (D-78): the first enrichment fits in one run, with room to spare. */
export const DEFAULT_API_BUDGET = 2000;
/** The budget may not exceed half of the daily quota (01 §5.3). */
export const MAX_API_BUDGET = DATA_API_DAILY_QUOTA / 2;

export type ApiEnv = {
  /** The key, null when absent or unusable. */
  key: string | null;
  budget: number;
  /** Problems found in `.env`, in French, without the key. */
  problems: string[];
};

/** Reads the Data API settings from the text of a `.env` file. */
export function apiEnvFromText(text: string): ApiEnv {
  const values = parseEnv(text);
  const problems: string[] = [];
  let key: string | null = null;
  const rawKey = values.YOUTUBE_API_KEY;
  if (rawKey !== undefined && rawKey.trim() !== '') {
    const parsed = ApiKeySchema.safeParse(rawKey);
    if (parsed.success) key = parsed.data;
    else
      problems.push(
        "YOUTUBE_API_KEY n'a pas la forme d'une clé d'API (lettres, chiffres, « - » et « _ ») : ignorée.",
      );
  }
  let budget = DEFAULT_API_BUDGET;
  const rawBudget = values.YOUTUBE_API_BUDGET;
  if (rawBudget !== undefined && rawBudget.trim() !== '') {
    const value = Number(rawBudget.trim());
    if (Number.isInteger(value) && value >= 1 && value <= MAX_API_BUDGET) budget = value;
    else
      problems.push(
        `YOUTUBE_API_BUDGET doit être un nombre entier d'unités de 1 à ${MAX_API_BUDGET} : budget par défaut (${DEFAULT_API_BUDGET}).`,
      );
  }
  return { key, budget, problems };
}

/** The settings when the API is not to be called (`--no-api`): `.env` is not read. */
export const NO_API_ENV: ApiEnv = { key: null, budget: DEFAULT_API_BUDGET, problems: [] };

/** Reads the Data API settings from `.env` at `path`; without the file, no key and the default budget. */
export function readApiEnv(path: string): ApiEnv {
  if (!existsSync(path)) return { key: null, budget: DEFAULT_API_BUDGET, problems: [] };
  return apiEnvFromText(readFileSync(path, 'utf8'));
}
