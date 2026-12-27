import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { streetPack } from './scripts/street-pack.mjs';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { textArticle } from './src/text-content.js';

const local = path => fileURLToPath(new URL(path, import.meta.url));

// Only changed models need a new browser cache key after a deployment.
const artVersions = Object.fromEntries(readdirSync(local('./public/art'))
  .filter(file => file.endsWith('.glb'))
  .map(file => [file.slice(0,-4), createHash('sha256')
    .update(readFileSync(local('./public/art/' + file))).digest('hex').slice(0,16)]));

function streets() {
  let asset;
  return {
    name: 'atlas-street-pack',
    apply: 'build',
    config() {
      const pack = streetPack();
      asset = pack.asset;
      return { define: { __ATLAS_STREETS__: JSON.stringify(pack.manifest) } };
    },
    generateBundle() { this.emitFile(asset); }
  };
}

export default defineConfig({
  define: { __ATLAS_ART_VERSIONS__: JSON.stringify(artVersions) },
  plugins: [streets(), { name: 'atlas-text-article', transformIndexHtml: html => html.replace('<!-- atlas-text -->', () => textArticle()) }],
  server: {
    host: '0.0.0.0',
    proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false } }
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: { input: {
      atlas: local('./index.html'),
      text: local('./text.html'),
      attribution: local('./art/character-attribution.html')
    } }
  }
});
