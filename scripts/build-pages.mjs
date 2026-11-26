import { writeFile } from 'node:fs/promises';
import { build as bundle } from 'esbuild';
import { build } from 'vite';

const outDir = 'artifacts/cloudflare-pages';
await build({ build: { outDir, emptyOutDir: true } });
await bundle({
  entryPoints: ['worker/worker.js'],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  outfile: `${outDir}/_worker.js`
});

// Serve static map assets directly through Pages. Only the API needs a Function.
const routes = { version: 1, include: ['/api/*'], exclude: [] };
await writeFile(`${outDir}/_routes.json`, JSON.stringify(routes, null, 2) + '\n');
