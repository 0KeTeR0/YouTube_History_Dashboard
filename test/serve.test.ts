import { mkdirSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { IngestError } from '../src/ingest/backup-file.ts';
import type { IngestResult } from '../src/ingest/ingest.ts';
import {
  fingerprintFile,
  interfaceFingerprint,
  needsBuild,
  saveFingerprint,
} from '../src/serve/build-fingerprint.ts';
import { chromeCandidates, openInChrome } from '../src/serve/chrome.ts';
import { DATASET_URL, datasetMiddleware } from '../src/serve/dataset-plugin.ts';
import { prepareData } from '../src/serve/prepare-data.ts';

const ROOT = join(import.meta.dirname, '..');

describe('the dataset middleware serves data/dataset.json and nothing else of data/ (D-20)', () => {
  const folder = mkdtempSync(join(tmpdir(), 'yohida-serve-'));
  const dataset = join(folder, 'dataset.json');
  writeFileSync(dataset, '{"format":"yohida-dataset"}', 'utf8');
  writeFileSync(join(folder, 'other.json'), '{"secret":true}', 'utf8');
  let server: Server;
  let base = '';

  beforeAll(async () => {
    const middleware = datasetMiddleware(dataset);
    server = createServer((request, response) =>
      middleware(request, response, () => {
        response.statusCode = 299;
        response.end('next');
      }),
    );
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    rmSync(folder, { recursive: true, force: true });
  });

  it('serves the dataset as JSON, never cached', async () => {
    const response = await fetch(`${base}${DATASET_URL}`);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('application/json');
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.text()).toBe('{"format":"yohida-dataset"}');
  });

  it('answers HEAD without a body', async () => {
    const response = await fetch(`${base}${DATASET_URL}`, { method: 'HEAD' });
    expect(response.status).toBe(200);
    expect(response.headers.get('content-length')).toBe(String(statSync(dataset).size));
  });

  it.each([
    '/data/other.json',
    '/data/',
    '/data',
    '/Data/dataset.json',
    '/DATA/other.json',
    '/data/%2e%2e/data/other.json',
    '/data/api-cache/videos.json',
    '/data/dataset.json.tmp',
    '/data/%E0%A4%A',
  ])('refuses %s', async (path) => {
    const response = await fetch(`${base}${path}`);
    expect(response.status).toBe(404);
    expect(await response.text()).not.toContain('secret');
  });

  it('refuses to write', async () => {
    const response = await fetch(`${base}${DATASET_URL}`, { method: 'POST', body: '{}' });
    expect(response.status).toBe(404);
  });

  it('passes every other path on', async () => {
    const response = await fetch(`${base}/index.html`);
    expect(response.status).toBe(299);
  });

  it('answers 404 when the dataset does not exist', async () => {
    const missing = datasetMiddleware(join(folder, 'missing.json'));
    const missingServer = createServer((request, response) => missing(request, response, () => {}));
    await new Promise<void>((resolve) => missingServer.listen(0, '127.0.0.1', resolve));
    const port = (missingServer.address() as AddressInfo).port;
    const response = await fetch(`http://127.0.0.1:${port}${DATASET_URL}`);
    expect(response.status).toBe(404);
    await new Promise((resolve) => missingServer.close(resolve));
  });
});

describe('the build holds no data (D-20)', () => {
  it('npm run build writes only the page and its assets, without any dataset', async () => {
    const outDir = mkdtempSync(join(tmpdir(), 'yohida-dist-'));
    try {
      await build({ root: ROOT, logLevel: 'silent', build: { outDir, emptyOutDir: true } });
      const files = readdirSync(outDir, { recursive: true, withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) =>
          join(entry.parentPath, entry.name)
            .slice(outDir.length + 1)
            .replaceAll('\\', '/'),
        );
      expect(files).toContain('index.html');
      expect(files.every((file) => file === 'index.html' || /^assets\/[^/]+\.(js|css)$/.test(file))).toBe(
        true,
      );
      expect(files.some((file) => file.endsWith('.json') || file.startsWith('data'))).toBe(false);
    } finally {
      rmSync(outDir, { recursive: true, force: true });
    }
  }, 60_000);
});

describe('npm start builds only when the interface changed', () => {
  function project() {
    const root = mkdtempSync(join(tmpdir(), 'yohida-fingerprint-'));
    mkdirSync(join(root, 'src', 'ui'), { recursive: true });
    mkdirSync(join(root, 'src', 'ingest'), { recursive: true });
    writeFileSync(join(root, 'index.html'), '<!doctype html>');
    writeFileSync(join(root, 'src', 'ui', 'main.tsx'), 'export {};\n');
    writeFileSync(join(root, 'src', 'ingest', 'ingest.ts'), 'export {};\n');
    return root;
  }

  it('changes with a source of the interface, not with the preparation nor the line endings', () => {
    const root = project();
    try {
      const first = interfaceFingerprint(root);
      writeFileSync(join(root, 'src', 'ingest', 'ingest.ts'), 'export const changed = 1;\n');
      expect(interfaceFingerprint(root)).toBe(first);
      writeFileSync(join(root, 'src', 'ui', 'main.tsx'), 'export {};\r\n');
      expect(interfaceFingerprint(root)).toBe(first);
      writeFileSync(join(root, 'src', 'ui', 'main.tsx'), 'export const x = 1;\n');
      expect(interfaceFingerprint(root)).not.toBe(first);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('needs a build without dist/, then not after a build of the same sources', () => {
    const root = project();
    try {
      const fingerprint = interfaceFingerprint(root);
      expect(needsBuild(root, fingerprint)).toBe(true);
      mkdirSync(join(root, 'dist'));
      writeFileSync(join(root, 'dist', 'index.html'), '');
      expect(needsBuild(root, fingerprint)).toBe(true);
      saveFingerprint(root, fingerprint);
      expect(fingerprintFile(root).startsWith(join(root, 'node_modules'))).toBe(true);
      expect(needsBuild(root, fingerprint)).toBe(false);
      expect(needsBuild(root, '0'.repeat(64))).toBe(true);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('npm start prepares the data, or falls back on the dataset already there', () => {
  const unchanged = {
    status: 'unchanged',
    backup: {
      name: 'test.yth-backup.json.gz',
      head: { format: 'yt-historian-backup', version: 2, createdAt: '2026-12-07T19:00:00.000Z' },
    },
    skipped: [],
    api: {
      mode: 'no-key',
      budget: 2000,
      run: null,
      pending: { videos: 0, channels: 0, categories: 0, units: 0 },
      quota: { day: '2026-12-07', units: 0, exhausted: false },
    },
  } as unknown as IngestResult;

  it('reports the preparation and says when it rebuilds', async () => {
    const lines: string[] = [];
    const outcome = await prepareData({
      runIngest: async (onRebuild) => {
        onRebuild();
        return unchanged;
      },
      datasetTime: () => null,
      datasetLabel: 'data/dataset.json',
      log: (line) => lines.push(line),
    });
    expect(outcome).toBe('fresh');
    expect(lines.join('\n')).toContain('préparation du dataset (quelques secondes)');
    expect(lines.join('\n')).toContain('Rien à faire');
  });

  it('opens the previous dataset when the preparation fails, and says so', async () => {
    const lines: string[] = [];
    const outcome = await prepareData({
      runIngest: async () => {
        throw new IngestError('empty_folder', 'Aucune sauvegarde dans le dossier');
      },
      datasetTime: () => new Date('2026-12-06T08:00:00.000Z'),
      datasetLabel: 'data/dataset.json',
      log: (line) => lines.push(line),
    });
    expect(outcome).toBe('stale');
    expect(lines.join('\n')).toContain('Préparation impossible : Aucune sauvegarde dans le dossier');
    expect(lines.join('\n')).toContain('déjà préparé');
  });

  it('stops on the message when there is no dataset to open', async () => {
    const lines: string[] = [];
    const outcome = await prepareData({
      runIngest: async () => {
        throw new IngestError('invalid', 'Sauvegarde invalide');
      },
      datasetTime: () => null,
      datasetLabel: 'data/dataset.json',
      log: (line) => lines.push(line),
    });
    expect(outcome).toBe('failed');
    expect(lines.join('\n')).toContain('Sauvegarde invalide');
  });
});

describe('opening Chrome', () => {
  const env = {
    PROGRAMFILES: 'C:\\PF',
    'PROGRAMFILES(X86)': 'C:\\PF86',
    LOCALAPPDATA: 'C:\\Users\\u\\AppData\\Local',
  };

  it('looks for chrome.exe machine-wide, then per user', () => {
    expect(chromeCandidates(env).map((path) => path.replaceAll('/', '\\'))).toEqual([
      'C:\\PF\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\PF86\\Google\\Chrome\\Application\\chrome.exe',
      'C:\\Users\\u\\AppData\\Local\\Google\\Chrome\\Application\\chrome.exe',
    ]);
  });

  it('opens Chrome when found, else the default browser', () => {
    const calls: [string, string[]][] = [];
    const run = (command: string, args: string[]) => calls.push([command, args]);
    const chrome = chromeCandidates(env)[2] as string;
    expect(openInChrome('http://localhost:4173/', 'win32', env, (path) => path === chrome, run).browser).toBe(
      'chrome',
    );
    expect(openInChrome('http://localhost:4173/', 'win32', env, () => false, run).browser).toBe('default');
    expect(calls).toEqual([
      [chrome, ['http://localhost:4173/']],
      ['explorer.exe', ['http://localhost:4173/']],
    ]);
  });
});
