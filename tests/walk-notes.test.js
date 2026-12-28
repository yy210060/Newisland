import assert from 'node:assert/strict';
import test from 'node:test';
import {dailyIslands, inset, memorialIsland, overseasIslands, regularIslands} from '../src/islands.js';
import {walkNote} from '../src/walk-notes.js';

test('each walk stop has its own short bilingual observation, independent of time and interaction',()=>{
  const ids=[...regularIslands,...dailyIslands,...overseasIslands,inset].map(site=>site.id).concat('qixing');
  for(const english of [false,true]){
    const texts=ids.map(id=>walkNote(id,english));
    assert.equal(new Set(texts).size,ids.length);
    for(const [index,text] of texts.entries()){
      assert.ok(text.length>0 && text.length<=(english?165:62),ids[index]);
      assert.equal(/\p{Script=Han}/u.test(text),!english,ids[index]);
      assert.ok((text.match(/[。.]/g)?.length??0)<=2,ids[index]);
      assert.doesNotMatch(text,/[?？<>]|收集|蒐集|任務|模擬|\b(?:collect|mission|quest|simulation)\b/i);
    }
  }
  assert.equal(walkNote('plaza'),walkNote('plaza',false));
  assert.match(walkNote('qixing',true),/audio description/);
});

test('no walk prompt or fallback for the memorial, unlisted places and unknown keys',()=>{
  for(const id of [memorialIsland.id,'toString','__proto__','unknown',null,undefined]){
    assert.equal(walkNote(id),'');
    assert.equal(walkNote(id,true),'');
  }
});

import {textArticle} from '../src/text-content.js';
test('all 24 field notes are available as selectable text without starting WebGL',()=>{
  const markup=textArticle();
  assert.equal((markup.match(/tabindex="0" data-text-block data-walk-note="/g)||[]).length,24);
  assert.ok(!markup.includes('data-walk-note="transitional-justice"'));
});
test('the in-map text edition uses English notes at the initial render',()=>{
  const items=Array.from(textArticle(true).matchAll(/data-walk-note="([^"]+)">([^<]+)</g));
  assert.equal(items.length,24);
  for(const entry of items)assert.doesNotMatch(entry[2],/\p{Script=Han}/u);
});
