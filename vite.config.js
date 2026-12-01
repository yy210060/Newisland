import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { textArticle } from './src/text-content.js';

const local = path => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  plugins: [{ name: 'atlas-text-article', transformIndexHtml: html => html.replace('<!-- atlas-text -->', textArticle) }],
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
