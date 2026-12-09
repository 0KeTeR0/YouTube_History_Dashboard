/**
 * `npm start [-- --backup <file>] [--force] [--no-api] [--no-open] [--port <n>]` (docs/01-ARCHITECTURE.md §2.1
 * step 7, D-15): prepares data/dataset.json when a source changed (with the Data API for the ids its cache does
 * not know, unless `--no-api`, D-78), builds the interface when its sources changed, serves `dist/` and the
 * dataset on localhost, and opens the page in Chrome. Stops with Ctrl+C.
 */
import { statSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { build, preview } from 'vite';
import { NO_API_ENV, readApiEnv } from '../src/ingest/api-env.ts';
import { defaultBackupFolder } from '../src/ingest/backup-file.ts';
import { ingest } from '../src/ingest/ingest.ts';
import { interfaceFingerprint, needsBuild, saveFingerprint } from '../src/serve/build-fingerprint.ts';
import { openInChrome } from '../src/serve/chrome.ts';
import { prepareData } from '../src/serve/prepare-data.ts';
import { apiCallsLine, DATASET_PATH, ENV_PATH } from './ingest.ts';

const ROOT = join(import.meta.dirname, '..');
const DEFAULT_PORT = 4173;

const USAGE = `Usage : npm start [-- --backup <fichier>] [--force] [--no-api] [--no-open] [--port <n>]
  --backup <fichier>  prépare depuis cette sauvegarde au lieu de la plus récente de ${defaultBackupFolder()}
  --force             refait le dataset et le build même si rien n'a changé
  --no-api            n'appelle pas la Data API (le cache est lu)
  --no-open           n'ouvre pas Chrome (l'adresse est affichée)
  --port <n>          port local (${DEFAULT_PORT} par défaut ; le suivant s'il est pris)`;

const log = (line: string) => console.log(line);
const seconds = (ms: number) => `${(ms / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} s`;

async function main() {
  const { values } = parseArgs({
    allowNegative: true,
    options: {
      backup: { type: 'string' },
      force: { type: 'boolean', default: false },
      api: { type: 'boolean', default: true },
      open: { type: 'boolean', default: true },
      port: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    log(USAGE);
    return;
  }
  const port = values.port === undefined ? DEFAULT_PORT : Number(values.port);
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    console.error(`Port invalide : ${values.port}\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  // 1. Data: the preparation, or the dataset already there if it fails.
  // With --no-api, .env is not even read.
  const env = values.api ? readApiEnv(ENV_PATH) : NO_API_ENV;
  for (const problem of env.problems) log(`.env : ${problem}`);
  const outcome = await prepareData({
    runIngest: (onRebuild) =>
      ingest({
        backupFolder: defaultBackupFolder(),
        backupFile: values.backup,
        datasetPath: DATASET_PATH,
        force: values.force,
        api: { key: env.key, budget: env.budget, calls: values.api },
        onRebuild,
        onApiCalls: (plan) => log(apiCallsLine(plan)),
      }),
    datasetTime: () => {
      try {
        return statSync(DATASET_PATH).mtime;
      } catch {
        return null;
      }
    },
    datasetLabel: 'data/dataset.json',
    log,
  });
  if (outcome === 'failed') {
    process.exitCode = 1;
    return;
  }

  // 2. Interface: built only when its sources changed.
  const fingerprint = interfaceFingerprint(ROOT);
  if (values.force || needsBuild(ROOT, fingerprint)) {
    log("Interface : sources changées, build de l'interface…");
    const start = performance.now();
    await build({ root: ROOT, logLevel: 'warn' });
    saveFingerprint(ROOT, fingerprint);
    log(`Interface : build fait en ${seconds(performance.now() - start)}.`);
  } else {
    log('Interface : à jour, pas de build.');
  }

  // 3. Serving of dist/ and the dataset on localhost (D-20), then Chrome.
  const server = await preview({
    root: ROOT,
    logLevel: 'warn',
    preview: { host: 'localhost', port, strictPort: false, open: false },
  });
  const url = server.resolvedUrls?.local[0] ?? `http://localhost:${port}/`;
  log(`Tableau de bord : ${url}  (Ctrl+C pour arrêter)`);
  if (values.open) {
    const opened = openInChrome(url);
    if (opened.browser === 'default')
      log('Chrome introuvable : la page s’ouvre dans le navigateur par défaut.');
  }
}

if (import.meta.main) {
  main().catch((error: unknown) => {
    if (String((error as { code?: unknown }).code).startsWith('ERR_PARSE_ARGS')) {
      console.error(`${(error as Error).message}\n${USAGE}`);
    } else console.error(error);
    process.exitCode = 1;
  });
}
