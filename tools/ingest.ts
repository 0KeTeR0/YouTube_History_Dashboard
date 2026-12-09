/**
 * `npm run ingest [-- --backup <file>] [--force] [--no-api]`: prepares data/dataset.json from the latest
 * YT-Historian backup (docs/01-ARCHITECTURE.md §2.1, §6.2), completed by the Data API through its cache (P7,
 * D-78): with a key in `.env`, the ids the cache does not know are asked for, within the budget; `--no-api`
 * asks nothing. Rewrites nothing when the backup, the cache and the code are unchanged.
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { NO_API_ENV, readApiEnv } from '../src/ingest/api-env.ts';
import { defaultBackupFolder, IngestError } from '../src/ingest/backup-file.ts';
import { ingest } from '../src/ingest/ingest.ts';
import { ingestReportText } from '../src/ingest/report-text.ts';

const ROOT = join(import.meta.dirname, '..');
export const DATASET_PATH = join(ROOT, 'data', 'dataset.json');
/** `.env`, read by Node only (D-29); the key never leaves the preparation. */
export const ENV_PATH = join(ROOT, '.env');

const USAGE = `Usage : npm run ingest [-- --backup <fichier>] [--force] [--no-api]
  --backup <fichier>  lit cette sauvegarde au lieu de la plus récente de ${defaultBackupFolder()}
  --force             refait le dataset même si rien n'a changé
  --no-api            n'appelle pas la Data API (le cache est lu ; le rapport dit ce qui reste à demander)`;

/** The line said when the API is about to be asked (it may take a few minutes the first time). */
export const apiCallsLine = (plan: { videos: number; channels: number; units: number }) =>
  `Data API : demande de ${plan.videos.toLocaleString('fr-FR')} vidéo(s) et ${plan.channels.toLocaleString('fr-FR')} chaîne(s), environ ${plan.units.toLocaleString('fr-FR')} unité(s)…`;

async function main() {
  const { values } = parseArgs({
    allowNegative: true,
    options: {
      backup: { type: 'string' },
      force: { type: 'boolean', default: false },
      api: { type: 'boolean', default: true },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  // With --no-api, .env is not even read.
  const env = values.api ? readApiEnv(ENV_PATH) : NO_API_ENV;
  for (const problem of env.problems) console.log(`.env : ${problem}`);
  const result = await ingest({
    backupFolder: defaultBackupFolder(),
    backupFile: values.backup,
    datasetPath: DATASET_PATH,
    force: values.force,
    api: { key: env.key, budget: env.budget, calls: values.api },
    onApiCalls: (plan) => console.log(apiCallsLine(plan)),
  });
  console.log(ingestReportText(result, 'data/dataset.json'));
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    if (error instanceof IngestError) console.error(`Préparation impossible : ${error.message}`);
    else if (String((error as { code?: unknown }).code).startsWith('ERR_PARSE_ARGS')) {
      console.error(`${(error as Error).message}\n${USAGE}`);
    } else console.error(error);
    process.exitCode = 1;
  });
}
