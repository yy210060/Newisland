import test from 'node:test';
import assert from 'node:assert/strict';
import {stories,localizedStories} from '../src/observatory-stories.js';
import {regions,topics,validateEdition} from '../src/observatory-rules.js';

test('each observatory region has one distinct dated exhibition and a geographic pin',()=>{
  assert.equal(stories[0].id,'hk');
  assert.equal(stories.length,regions.length);
  assert.deepEqual(new Set(stories.map(row=>row.id)),new Set(regions));
  assert.deepEqual(new Set(stories.map(row=>row.category)),new Set(topics));
  assert.equal(new Set(stories.map(row=>row.sources[0].url)).size,stories.length);
  assert.equal(new Set(stories.map(row=>[row.lat,row.lon].join(','))).size,stories.length);
  for(const row of stories){
    assert.ok(Number.isFinite(row.lat)&&Math.abs(row.lat)<=90,row.id);
    assert.ok(Number.isFinite(row.lon)&&Math.abs(row.lon)<=180,row.id);
    // Initial copy must also be valid in the editor, including its source policy.
    const {sources}=validateEdition(row);
    assert.deepEqual(sources,row.sources);
    assert.ok(sources[0].label.includes(row.date),row.id);
    assert.ok(sources.length>=2,row.id);
    assert.equal(new Set(sources.map(s=>s.url)).size,sources.length);
  }
});

test('bilingual exhibits preserve event, source and pin while translating accessible copy',()=>{
  const zh=localizedStories(),en=localizedStories(true);
  for(const [i,{zh:chinese,en:english,...common}] of stories.entries()){
    assert.deepEqual(zh[i],{...common,...chinese});
    assert.deepEqual(en[i],{...common,...english});
    for(const key of ['name','title','lead','context','rights','question','action','scene']){
      assert.match(chinese[key],/\p{Script=Han}/u,common.id+' '+key);
      assert.match(english[key],/[A-Za-z]/,common.id+' '+key);
      assert.doesNotMatch(english[key],/\p{Script=Han}/u,common.id+' '+key);
    }
  }
});

test('Hong Kong distinguishes the government and UN positions and links both original statements',()=>{
  const hk=localizedStories().find(item=>item.id==='hk');
  assert.equal(hk.name,'香港');
  assert.match(hk.lead,/中央社報導.*呼籲/);
  assert.ok(hk.sources.some(s=>s.label.includes('2026-12-24')&&new URL(s.url).hostname==='www.cna.com.tw'));
  assert.match(hk.context,/香港特區政府/);
  assert.match(hk.context,/聯合國人權事務高級專員/);
  assert.match(hk.rights,/第 19 條/);
  const statements=hk.sources.filter(ref=>ref.label.includes(hk.date));
  assert.deepEqual(new Set(statements.map(ref=>new URL(ref.url).hostname)),new Set(['www.info.gov.hk','www.ohchr.org']));
});
