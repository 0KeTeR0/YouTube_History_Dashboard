/** Synthetic datasets for the tests: a synthetic backup through the real normalisation (D-24, D-25). */
import { parseBackup } from '../../src/core/backup/backup.ts';
import { DATASET_FORMAT, DATASET_VERSION, type Dataset, parseDataset } from '../../src/core/dataset.ts';
import { TIME_ZONE } from '../../src/core/time.ts';
import { type NormalizedData, normalizeBackup } from '../../src/ingest/normalize.ts';
import { type BackupTables, backupDocument } from './backup.ts';

export function normalizedFrom(tables: BackupTables): NormalizedData {
  return normalizeBackup(parseBackup(backupDocument(tables)).data, TIME_ZONE);
}

export function datasetFrom(tables: BackupTables): Dataset {
  const normalized = normalizedFrom(tables);
  return parseDataset({
    format: DATASET_FORMAT,
    version: DATASET_VERSION,
    createdAt: '2026-12-07T20:00:00.000Z',
    timeZone: TIME_ZONE,
    sources: {
      backup: {
        file: 'test.yth-backup.json.gz',
        createdAt: '2026-12-07T19:00:00.000Z',
        formatVersion: 2,
        sha256: '0'.repeat(64),
      },
      apiCache: null,
      takeout: null,
      builder: '1'.repeat(64),
    },
    ...normalized,
  });
}
