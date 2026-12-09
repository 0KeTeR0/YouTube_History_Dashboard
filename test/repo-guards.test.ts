import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The repository is public: personal data, secrets and the local framing notes must stay out of git
 * (docs/01-ARCHITECTURE.md §5.1, D-25, D-29).
 */
describe('.gitignore', () => {
  const lines = new Set(
    readFileSync(new URL('../.gitignore', import.meta.url), 'utf8')
      .split(/\r?\n/)
      .map((line) => line.trim()),
  );

  it.each([
    'node_modules/',
    'dist/',
    'data/',
    'private/',
    '*.yth-backup.json.gz',
    'watch-history*.json',
    'takeout*.zip',
    '.env',
    '/CADRAGE.md',
    '/FONCTIONNALITES.md',
    '/analyses/',
    '/briefs/',
  ])('ignores %s', (pattern) => {
    expect(lines.has(pattern)).toBe(true);
  });
});

/** The key of the Data API stays in `.env`, read by Node only (docs/01-ARCHITECTURE.md §5.2, D-29, D-77). */
describe('key of the Data API', () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

  it('ships an empty .env.example', () => {
    const lines = read('../.env.example')
      .split(/\r?\n/)
      .filter((line) => line.trim() !== '' && !line.trim().startsWith('#'));
    expect(lines).toEqual(['YOUTUBE_API_KEY=', 'YOUTUBE_API_BUDGET=']);
  });

  it('is never a variable that Vite would hand to the browser', () => {
    expect(read('../vite.config.ts')).not.toMatch(/envPrefix|loadEnv|define\s*:/);
    for (const path of [
      '../.env.example',
      '../src/ingest/api-env.ts',
      '../tools/ingest.ts',
      '../tools/start.ts',
    ])
      expect(read(path)).not.toMatch(/VITE_YOUTUBE|import\.meta\.env\.YOUTUBE/);
  });

  it('is read by the preparation only, never by the interface nor the query layer', () => {
    const root = fileURLToPath(new URL('../src/', import.meta.url));
    const files = readdirSync(root, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
      .map((entry) => join(entry.parentPath, entry.name));
    const named = (pattern: RegExp) =>
      files
        .filter((file) => pattern.test(readFileSync(file, 'utf8')))
        .map((file) => relative(root, file).split(sep).join('/'));
    // One reader of .env, which never fills process.env.
    expect(named(/parseEnv|loadEnvFile|process\.env\.YOUTUBE|process\.env\[/)).toEqual(['ingest/api-env.ts']);
    // The interface and the query layer never even name the key.
    expect(named(/YOUTUBE_API/).filter((file) => !file.startsWith('ingest/'))).toEqual([]);
  });
});
