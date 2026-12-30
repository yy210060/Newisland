import test from 'node:test';
import assert from 'node:assert/strict';
import {groundById,regularIslands} from '../src/islands.js';
import {walkLoop} from '../src/routes.js';
import {streetLayout} from '../src/street-layout.js';
import {promenade} from '../src/promenade.js';

test('the public plot reservations cover the full width of each new ring including detours',()=>{
  for(const island of groundById.values()){
    if(['beach-island','okinawa','transitional-justice','harbor-island'].includes(island.id))continue;
    const [ring,spur]=promenade(island).walks;
    const streets=streetLayout(island);
    const count=walkLoop(island.id).length-1;
    assert.ok(ring.width>=1.70 && ring.width>spur.width,island.id);
    for(let i=0;i<count;i++)assert.equal(streets.protectedRoutes[i].width,ring.width,island.id);
    assert.equal(streets.protectedRoutes[count].width,spur.width,island.id);
  }
});

test('campus and station catchments have wider avenues while working quays, beaches and the quiet garden keep their scale',()=>{
  const roads=id=>promenade(groundById.get(id)).walks.slice(0,2).map(w=>w.width);
  for(const {id} of regularIslands)assert.deepEqual(roads(id),[id==='soochow'?2.05:1.80,1.70],id);
  for(const id of ['care-island','learning-island','airport-island'])assert.deepEqual(roads(id),[1.95,1.70]);
  assert.deepEqual(roads('mall-island'),[2.20,1.85]);
  assert.deepEqual(roads('red-tile-village'),[1.70,1.50]);
  for(const id of ['harbor-island','transitional-justice'])assert.deepEqual(roads(id),[1.44,1.26]);
  for(const id of ['beach-island','okinawa'])assert.equal(roads(id)[0],1.26);
});
