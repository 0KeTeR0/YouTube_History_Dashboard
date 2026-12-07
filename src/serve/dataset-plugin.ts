/**
 * Serving of the dataset (docs/01-ARCHITECTURE.md §2.2, D-20): a middleware of Vite's dev server and preview
 * serves `data/dataset.json` at a fixed address, and nothing else of `data/` (API cache, Takeout). The dataset
 * is never copied into `public/` nor `dist/`; the servers listen on localhost only. Node only.
 */
import { createReadStream, statSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { DATASET_URL } from '../core/dataset.ts';

export { DATASET_URL };

/**
 * Files Vite's dev server must never serve, besides its own defaults (01 §5.1): personal data, the local
 * framing notes and the backups. The dev server serves the project's root; the dataset goes through the
 * middleware only.
 */
export const DENIED_FILES = [
  '.env',
  '.env.*',
  '*.{crt,pem,key,p12,pfx,cer,der}',
  '.npmrc',
  '.yarnrc.yml',
  '**/.git/**',
  '**/data/**',
  '**/private/**',
  '**/analyses/**',
  '**/briefs/**',
  '**/CADRAGE.md',
  '**/FONCTIONNALITES.md',
  '**/*.yth-backup*',
  '**/watch-history*.json',
  '**/takeout*.zip',
];

type Next = (error?: unknown) => void;

function notFound(response: ServerResponse, body: string) {
  response.statusCode = 404;
  response.setHeader('Content-Type', 'text/plain; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.end(body);
}

/** Path of a request, decoded; null when it cannot be decoded. */
function requestPath(request: IncomingMessage): string | null {
  const raw = (request.url ?? '/').split(/[?#]/, 1)[0] ?? '/';
  try {
    return decodeURIComponent(raw).replaceAll('\\', '/');
  } catch {
    return null;
  }
}

/**
 * Serves `datasetPath` at DATASET_URL (GET and HEAD); answers 404 to any other path under `/data` (whatever its
 * case: the file system of Windows ignores it) and passes everything else to the next middleware.
 */
export function datasetMiddleware(datasetPath: string) {
  return (request: IncomingMessage, response: ServerResponse, next: Next) => {
    const path = requestPath(request);
    if (path === null) {
      notFound(response, 'Not found');
      return;
    }
    const lower = path.toLowerCase();
    if (lower !== '/data' && !lower.startsWith('/data/')) {
      next();
      return;
    }
    if (path !== DATASET_URL || (request.method !== 'GET' && request.method !== 'HEAD')) {
      notFound(response, 'Not found');
      return;
    }
    let size: number;
    try {
      size = statSync(datasetPath).size;
    } catch {
      notFound(response, 'No dataset: run npm run ingest');
      return;
    }
    response.statusCode = 200;
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('Content-Length', String(size));
    response.setHeader('Cache-Control', 'no-store');
    if (request.method === 'HEAD') {
      response.end();
      return;
    }
    const stream = createReadStream(datasetPath);
    stream.on('error', (error) => {
      if (!response.headersSent) next(error);
      else response.destroy(error);
    });
    stream.pipe(response);
  };
}

/**
 * Vite plugin: the dataset middleware in the dev server and the preview, before Vite's own middlewares.
 * `datasetPath` defaults to `<root>/data/dataset.json`.
 */
export function datasetPlugin(datasetPath?: string): Plugin {
  let path = datasetPath ?? '';
  return {
    name: 'yohida-dataset',
    configResolved(config) {
      if (datasetPath === undefined) path = join(config.root, 'data', 'dataset.json');
    },
    configureServer(server) {
      server.middlewares.use(datasetMiddleware(path));
    },
    configurePreviewServer(server) {
      server.middlewares.use(datasetMiddleware(path));
    },
  };
}
