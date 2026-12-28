import test from 'node:test';
import assert from 'node:assert/strict';
import {groundById} from '../src/islands.js';
import {streetLayout} from '../src/street-layout.js';
import {streetCastings} from '../src/street-castings.js';

test('District ironwork lies entirely within the paving and leaves natural areas untouched',()=>{
  let total=0;
  for(const [id,island] of groundById){
    const lids=streetCastings(island);
    assert.equal(lids.length,3);
    const visible=lids.filter(c=>c.w>0);
    if(['beach-island','red-tile-village','transitional-justice'].includes(id))assert.equal(visible.length,0);
    for(const {x,y,w} of visible){
      total++;
      const {lines,width}=streetLayout(island).walks[0];
      assert.ok(lines.some(([[a,b],[u,v]])=>Math.hypot(x-(u+a)*.5,y-(v+b)*.5)+w<width*.5));
      assert.equal(visible.filter(c=>Math.hypot(c.x-x,c.y-y)<island.radius*.81).length,1);
    }
  }
  assert.ok(total>=50);
});
