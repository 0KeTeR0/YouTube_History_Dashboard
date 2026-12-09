/**
 * Synthetic datasets for the tests: a synthetic backup through the real normalisation (D-24, D-25), and the
 * `api` fields from a synthetic cache of the Data API (none by default).
 */
import { parseBackup } from '../../src/core/backup/backup.ts';
import { DATASET_FORMAT, DATASET_VERSION, type Dataset, parseDataset } from '../../src/core/dataset.ts';
import { TIME_ZONE } from '../../src/core/time.ts';
import { type ApiCache, emptyApiCache } from '../../src/ingest/api-cache.ts';
import { apiFields } from '../../src/ingest/api-fields.ts';
import { type NormalizedData, normalizeBackup } from '../../src/ingest/normalize.ts';
import { type BackupTables, backupDocument } from './backup.ts';

export function normalizedFrom(tables: BackupTables): NormalizedData {
  return normalizeBackup(parseBackup(backupDocument(tables)).data, TIME_ZONE);
}

export function datasetFrom(tables: BackupTables, cache: ApiCache = emptyApiCache()): Dataset {
  const normalized = normalizedFrom(tables);
  const fields = apiFields(normalized.videos, normalized.channels, cache, TIME_ZONE);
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
      apiCache: cache.videos.size + cache.channels.size === 0 ? null : { sha256: '2'.repeat(64) },
      takeout: null,
      builder: '1'.repeat(64),
    },
    report: { ...normalized.report, api: fields.report },
    channels: fields.channels,
    videos: fields.videos,
    viewings: normalized.viewings,
    categories: fields.categories,
    topics: fields.topics,
  });
}
