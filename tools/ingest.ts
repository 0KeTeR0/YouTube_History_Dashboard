/**
 * `npm run ingest [-- --backup <file>] [--force]`: prepares data/dataset.json from the latest YT-Historian
 * backup (docs/01-ARCHITECTURE.md §2.1, §6.2). Rewrites nothing when the backup and the code are unchanged.
 */
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { defaultBackupFolder, IngestError } from '../src/ingest/backup-file.ts';
import { ingest } from '../src/ingest/ingest.ts';
import { ingestReportText } from '../src/ingest/report-text.ts';

export const DATASET_PATH = join(import.meta.dirname, '..', 'data', 'dataset.json');

const USAGE = `Usage : npm run ingest [-- --backup <fichier>] [--force]
  --backup <fichier>  lit cette sauvegarde au lieu de la plus récente de ${defaultBackupFolder()}
  --force             refait le dataset même si rien n'a changé`;

async function main() {
  const { values } = parseArgs({
    options: {
      backup: { type: 'string' },
      force: { type: 'boolean', default: false },
      help: { type: 'boolean', short: 'h', default: false },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  const result = await ingest({
    backupFolder: defaultBackupFolder(),
    backupFile: values.backup,
    datasetPath: DATASET_PATH,
    force: values.force,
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
