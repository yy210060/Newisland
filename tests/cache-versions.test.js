import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import config from '../vite.config.js';

test('only versioned artwork gets long-lived headers, never live APIs or documents',async()=>{
  const headers=await readFile(new URL('../public/_headers',import.meta.url),'utf8');
  assert.deepEqual(headers.split('\n').filter(line=>line.startsWith('/')),['/assets/*','/art/lod/*.bin','/art/*.glb','/terrain/*.webp']);
  for(const [folder,ext,key] of [['art/lod','bin','LOD'],['art','glb','ART'],['terrain','webp','TILE']]){
    const files=new URL('../public/'+folder+'/',import.meta.url);
    const names=(await readdir(files)).filter(file=>file.endsWith('.'+ext));
    const versions=JSON.parse(config.define['__ATLAS_'+key+'_VERSIONS__']);
    assert.equal(Object.keys(versions).length,names.length);
    for(const name of names){
      const digest=createHash('sha256').update(await readFile(new URL(name,files))).digest('hex');
      assert.equal(versions[name.slice(0,-ext.length-1)],digest.slice(0,16));
    }
  }
});
