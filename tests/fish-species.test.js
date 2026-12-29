import test from 'node:test';
import assert from 'node:assert/strict';
import {species} from '../src/fish-species.js';
import {habitatPools,reefSurvey} from '../src/fish-journal.js';

test('each fish model has one stable guide entry and a distinct Taiwan Fish Database taxon',()=>{
  assert.deepEqual(species.map(f=>f.id),['milkfish','mullet','grouper','porgy','mahi','mackerel','clown','salmon']);
  for(const key of ['name','en','scientific','url','bookmark'])assert.equal(new Set(species.map(f=>f[key])).size,species.length);
  for(const f of species){
    assert.match(f.url,/^https:\/\/fishdb\.sinica\.edu\.tw\/taxon\/\d+-fishdb$/);
    assert.match(f.scientific,/^[A-Z][a-z]+ [a-z]+(?: [a-z]+)?$/);
    assert.match(f.name,/\p{Script=Han}/u);
    assert.match(f.en,/[A-Za-z]+/);
    assert.match(f.colour,/^#[0-9a-f]{6}$/i);
    for(const copy of [f.tip,f.habitat,f.region]){
      assert.equal(copy.length,2);
      assert.match(copy[0],/\p{Script=Han}/u);
      assert.doesNotMatch(copy[1],/\p{Script=Han}/u);
      assert.match(copy[1],/[a-z]+/i);
    }
  }
});

test('the game length range honours each guide record, including small reef fish',()=>{
  const limits={milkfish:180,mullet:100,grouper:120,porgy:50,mahi:210,mackerel:44,clown:11};
  for(const fish of species){
    if(fish.id==='salmon'){
      assert.equal(fish.length,undefined);
      assert.equal(fish.pull,undefined);
      continue;
    }
    assert.ok(Number.isInteger(fish.pull)&&fish.pull>=19&&fish.pull<=33,fish.id);
    const span=fish.span??9;
    assert.ok(Number.isInteger(span)&&span>0);
    assert.ok(fish.length>0&&fish.length+span-1<=limits[fish.id],fish.id);
  }
});

test('the reef and stream observations never enter an angling pool',()=>{
  assert.deepEqual(reefSurvey,['clown']);
  const pool=new Set(Object.values(habitatPools).flat());
  assert.equal(pool.size,6);
  assert.ok(!pool.has('salmon')&&!pool.has('clown'));
  assert.ok(habitatPools.offshore.includes('mackerel'));
  assert.ok(habitatPools.reef.includes('grouper'));
});
