import preact from '@preact/preset-vite';
import { defineConfig } from 'vite';

/**
 * Interface build (docs/01-ARCHITECTURE.md §2.2). The dev server and the preview listen on this machine only
 * (§5.1); the dataset is never part of the build (D-20).
 */
export default defineConfig({
  plugins: [preact()],
  server: { host: 'localhost' },
  preview: { host: 'localhost' },
  build: { outDir: 'dist', target: 'es2024' },
});
