import { readFileSync } from 'node:fs';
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
