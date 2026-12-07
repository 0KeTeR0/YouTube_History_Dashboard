import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';
import { DENIED_FILES, datasetPlugin } from './src/serve/dataset-plugin.ts';

/**
 * Interface build (docs/01-ARCHITECTURE.md §2.2). The dev server and the preview listen on this machine only
 * (§5.1) and serve the dataset from data/ through a middleware (D-20); the dataset is never part of the build.
 * The dev server serves the project's root: personal files are denied (DENIED_FILES).
 */
export default defineConfig({
  plugins: [preact(), datasetPlugin()],
  publicDir: false,
  server: { host: 'localhost', fs: { deny: DENIED_FILES } },
  preview: { host: 'localhost' },
  // One local bundle (ECharts, zod, Preact), served from this machine: no need to split it.
  build: { outDir: 'dist', target: 'es2024', chunkSizeWarningLimit: 1000 },
});
