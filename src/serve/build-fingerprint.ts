/**
 * Fingerprint of the interface's sources (docs/01-ARCHITECTURE.md §2.1 step 7): `npm start` builds `dist/` only
 * when it changed, like the preparation with the code that shapes the dataset (D-38). Node only.
 *
 * Inputs: the files of `src/` read by the interface (everything but `src/ingest` and `src/serve`), `index.html`,
 * the configuration of the build and the locked dependencies. The fingerprint of the last build is kept in
 * `node_modules/.cache/yohida/`, out of `dist/` (which holds only what the browser receives).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const ROOT_FILES = ['index.html', 'vite.config.ts', 'tsconfig.json', 'package-lock.json'];
const SKIPPED = ['src/ingest/', 'src/serve/'];

function files(folder: string): string[] {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
}

/** SHA-256 of the interface's sources under `root` (line endings ignored). */
export function interfaceFingerprint(root: string): string {
  const paths = [...files(join(root, 'src')), ...ROOT_FILES.map((file) => join(root, file))]
    .filter((file) => existsSync(file))
    .map((file) => ({ file, path: relative(root, file).split(sep).join('/') }))
    .filter(({ path }) => !SKIPPED.some((skipped) => path.startsWith(skipped)))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const hash = createHash('sha256');
  for (const { file, path } of paths) {
    hash.update(`${path}\n`);
    hash.update(readFileSync(file).toString('utf8').replaceAll('\r\n', '\n'));
    hash.update('\n');
  }
  return hash.digest('hex');
}

/** Where the fingerprint of the last build is kept. */
export function fingerprintFile(root: string): string {
  return join(root, 'node_modules', '.cache', 'yohida', 'build-fingerprint.txt');
}

/** A build is needed when `dist/` has no page or was built from other sources. */
export function needsBuild(root: string, fingerprint: string): boolean {
  if (!existsSync(join(root, 'dist', 'index.html'))) return true;
  const file = fingerprintFile(root);
  if (!existsSync(file)) return true;
  return readFileSync(file, 'utf8').trim() !== fingerprint;
}

export function saveFingerprint(root: string, fingerprint: string) {
  const file = fingerprintFile(root);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${fingerprint}\n`, 'utf8');
}
