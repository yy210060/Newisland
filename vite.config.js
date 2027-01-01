import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { streetPack } from './scripts/street-pack.mjs';
import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { textExhibits } from './src/observatory-reading.js';
import { localizedStories } from './src/observatory-stories.js';
import { textArticle } from './src/text-content.js';

const local = path => fileURLToPath(new URL(path, import.meta.url));

// URLs follow each file's own bytes. Editing a landmark or a news page
// must not invalidate the whole model and paving library.
function versions(folder,extension){
  const root='./public/'+folder+'/';
  return Object.fromEntries(readdirSync(local(root))
    .filter(file=>file.endsWith(extension))
    .map(file=>[file.slice(0,-extension.length),createHash('sha256')
      .update(readFileSync(local(root+file))).digest('hex').slice(0,16)]));
}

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

// Request the two largest modules while the 3D page itself is loading.
// Modulepreload shares the import cache. Text and ink readers skip both.
function mapHints(){
  return {
    name:'atlas-map-hints',apply:'build',
    transformIndexHtml: {order:'post', handler(html,ctx){
      if(ctx.path!=='/index.html')return;
      const files=Object.values(ctx.bundle).filter(chunk=>chunk.type==='chunk' &&
        (chunk.name==='world'||chunk.name==='three.module')).map(chunk=>'/'+chunk.fileName);
      if(!files.length)return;
      const children=`try{
        if(!/^#text(?:-|$)/.test(location.hash) && !navigator.connection?.saveData &&
           JSON.parse(localStorage.getItem('scu-atlas-map-style-v1'))!=='ink'){
          for(const url of ${JSON.stringify(files)}){
            const link=document.createElement('link');
            link.rel='modulepreload';link.crossOrigin='anonymous';link.href=url;
            document.head.append(link);
          }
        }
      }catch{}`;
      return [{tag:'script',children,injectTo:'head'}];
    }}
  };
}

export default defineConfig({
  define: {
    __ATLAS_LOD_VERSIONS__: JSON.stringify(versions('art/lod','.bin')),
    __ATLAS_ART_VERSIONS__: JSON.stringify(versions('art','.glb')),
    __ATLAS_TILE_VERSIONS__: JSON.stringify(versions('terrain','.webp'))
  },
  plugins: [streets(), mapHints(), { name: 'atlas-text-article', transformIndexHtml: html => html.replace('<!-- atlas-text -->', () => textArticle(false,
    textExhibits({items:localizedStories(false),recommended:'hk',archives:[]},false))) }],
  server: {
    host: '0.0.0.0',
    proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: false } }
  },
  build: {
    chunkSizeWarningLimit: 650,
    rollupOptions: {
      input: {
        atlas: local('./index.html'),
        text: local('./text.html'),
        attribution: local('./art/character-attribution.html')
      },
      // Group already eager dependencies shared with lazy views. Keep the
      // actual readings and the 3D renderer out of the text page's startup.
      output: {
        onlyExplicitManualChunks: true,
        manualChunks(id) {
          if (id.includes('vite/preload-helper')) return 'reading-core';
          const name = id.match(/\/src\/([^/]+)\.js$/)?.[1];
          if (['ui','reading-preferences','text-selection','memorial','news-format','observatory-rules'].includes(name)) return 'reading-core';
          if (['citizens','city-reading','city-observations','editorial','scenic-views','bridge-references',
               'study-notes','facility-questions','history','topic-timeline','building-references','rail-data'].includes(name)) return 'map-catalogue';
        }
      }
    }
  }
});
