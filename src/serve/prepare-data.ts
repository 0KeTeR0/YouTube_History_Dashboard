/**
 * First step of `npm start` (docs/01-ARCHITECTURE.md §2.1 step 7, D-15): the preparation of P0 when a source
 * changed, with its report. When it fails (no backup, invalid backup), the dashboard still opens the dataset
 * already prepared, if there is one, and says so; otherwise it stops on the preparation's message. Node only.
 */
import { IngestError } from '../ingest/backup-file.ts';
import type { IngestResult } from '../ingest/ingest.ts';
import { ingestReportText, localDateTime } from '../ingest/report-text.ts';

export type PrepareDataDeps = {
  /** Runs the preparation; `onRebuild` is called when it rebuilds the dataset (the slow case). */
  runIngest: (onRebuild: () => void) => Promise<IngestResult>;
  /** Modification time of the dataset already written, null when there is none. */
  datasetTime: () => Date | null;
  /** Path of the dataset as shown to the user. */
  datasetLabel: string;
  log: (line: string) => void;
};

/** `fresh`: prepared or up to date; `stale`: the preparation failed, the previous dataset is used. */
export type PrepareDataOutcome = 'fresh' | 'stale' | 'failed';

export async function prepareData(deps: PrepareDataDeps): Promise<PrepareDataOutcome> {
  deps.log('Préparation : recherche de la dernière sauvegarde…');
  try {
    const result = await deps.runIngest(() =>
      deps.log(
        'Sauvegarde, cache de la Data API ou code changés : préparation du dataset (quelques secondes)…',
      ),
    );
    deps.log(ingestReportText(result, deps.datasetLabel));
    return 'fresh';
  } catch (error) {
    const message =
      error instanceof IngestError ? error.message : error instanceof Error ? error.message : String(error);
    deps.log(`Préparation impossible : ${message}`);
    if (!(error instanceof IngestError) && error instanceof Error && error.stack !== undefined) {
      deps.log(error.stack);
    }
    const previous = deps.datasetTime();
    if (previous === null) {
      deps.log(`Aucun dataset déjà préparé (${deps.datasetLabel}) : rien à ouvrir.`);
      return 'failed';
    }
    deps.log(
      `On ouvre le dataset déjà préparé (${deps.datasetLabel}, écrit le ${localDateTime(previous.toISOString())}) : il ne contient pas les visionnages plus récents.`,
    );
    return 'stale';
  }
}
