/**
 * Fingerprint of the preparation code (`sources.builder` of the dataset, docs/01-ARCHITECTURE.md §2.1 step 6,
 * D-38): SHA-256 of the TypeScript files of `src/core` (without the query layer, which does not shape the
 * dataset) and `src/ingest`, with their paths. A change of the code rebuilds the dataset on the next run without
 * a version to bump by hand.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SRC = join(import.meta.dirname, '..');

function tsFiles(folder: string): string[] {
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => join(entry.parentPath, entry.name));
}

export function builderFingerprint(src: string = SRC): string {
  const files = [...tsFiles(join(src, 'core')), ...tsFiles(join(src, 'ingest'))]
    .map((file) => ({ file, path: relative(src, file).split(sep).join('/') }))
    .filter(({ path }) => !path.startsWith('core/query/'))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const hash = createHash('sha256');
  for (const { file, path } of files) {
    // Line endings do not change the code.
    hash.update(`${path}\n${readFileSync(file, 'utf8').replaceAll('\r\n', '\n')}\n`);
  }
  return hash.digest('hex');
}
