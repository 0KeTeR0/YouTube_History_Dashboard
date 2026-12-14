import { describe, expect, it } from 'vitest';
import { type DatasetErrorCode, decodeDataset, parseDataset } from '../src/core/dataset.ts';
import { sampleTables } from './fixtures/backup.ts';
import { datasetFrom } from './fixtures/dataset.ts';

const valid = () => structuredClone(datasetFrom(sampleTables())) as unknown as Record<string, unknown>;
type Mutable = Record<string, unknown> & {
  viewings: Record<string, unknown>[];
  videos: Record<string, unknown>[];
};

const codeOf = (json: unknown): DatasetErrorCode | 'ok' => {
  try {
    parseDataset(json);
    return 'ok';
  } catch (error) {
    return (error as { code: DatasetErrorCode }).code;
  }
};

describe('dataset contract (01 §6.2)', () => {
  it('reads back what the preparation writes', () => {
    const dataset = datasetFrom(sampleTables());
    expect(decodeDataset(JSON.stringify(dataset))).toEqual(dataset);
  });

  it('refuses what is not a dataset, or a version it does not know', () => {
    expect(() => decodeDataset('{')).toThrow(expect.objectContaining({ code: 'not_json' }));
    expect(codeOf({ format: 'other', version: 1 })).toBe('not_a_dataset');
    // Version 1, without the fields of the Data API (P7): refused with the message to rebuild it.
    expect(codeOf({ ...valid(), version: 1 })).toBe('unsupported_version');
    // Version 2, before "My Activity" (P8): refused too.
    expect(codeOf({ ...valid(), version: 2 })).toBe('unsupported_version');
    expect(codeOf({ ...valid(), version: 4 })).toBe('unsupported_version');
    expect(() => parseDataset({ ...valid(), version: 1 })).toThrow(/npm run ingest/);
  });

  it('refuses an invalid dataset', () => {
    const cases: ((dataset: Mutable) => void)[] = [
      (dataset) => {
        dataset.extra = true;
      },
      (dataset) => {
        (dataset.viewings[0] as Record<string, unknown>).video = 99;
      },
      (dataset) => {
        (dataset.videos[0] as Record<string, unknown>).channel = 99;
      },
      (dataset) => {
        dataset.viewings.reverse();
      },
      (dataset) => {
        dataset.viewings.push({ ...dataset.viewings.at(-1) });
      },
      (dataset) => {
        (dataset.viewings[0] as Record<string, unknown>).hour = null;
      },
      (dataset) => {
        (dataset.viewings[0] as Record<string, unknown>).bar = 120;
      },
      (dataset) => {
        (dataset.viewings[0] as Record<string, unknown>).sources = [];
      },
      (dataset) => {
        (dataset.sources as Record<string, unknown>).builder = 'not a hash';
      },
    ];
    for (const mutate of cases) {
      const dataset = valid() as Mutable;
      mutate(dataset);
      expect(codeOf(dataset)).toBe('invalid');
    }
  });
});
