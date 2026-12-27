import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ranges, okinawa, groundById } from '../src/islands.js';
import { makeTerrain, terrainSampler, setInteriorGroundOpening } from '../src/terrain.js';

test('mountains and the overseas island reuse sampling triangles and keep independent scene state', () => {
  for (const island of [...ranges,okinawa]) {
    const height=terrainSampler(island);
    const a=makeTerrain(island), b=makeTerrain(island);
    assert.equal(terrainSampler(island),height);
    assert.notEqual(a,b);
    assert.notEqual(a.children[0],b.children[0]);
    assert.equal(a.children[0].geometry,b.children[0].geometry);
    assert.notEqual(a.children[0].material,b.children[0].material);
    setInteriorGroundOpening(a,[-.5,-.5,.5,.5]);
    assert.notEqual(a.children[0].material[1],b.children[0].material[1]);
    assert.equal(b.children[0].userData.interiorOpening,undefined);
    assert.ok(Number.isFinite(height(0,0)));
  }
});

test('terrain is invalidated by changes to its shape or an explicit dispose, never by translation alone', () => {
  const island={...groundById.get('housing')};
  const a=makeTerrain(island).children[0].geometry, first=terrainSampler(island);
  island.x+=5;
  const moved=makeTerrain(island);
  assert.equal(moved.children[0].geometry,a);
  assert.equal(moved.position.x,island.x);
  island.radius+=2;
  const b=makeTerrain(island).children[0].geometry, second=terrainSampler(island);
  assert.notEqual(a,b);
  assert.notEqual(first,second);
  a.dispose();
  assert.equal(terrainSampler(island),second);
  b.dispose();
  const c=makeTerrain(island).children[0].geometry;
  assert.notEqual(c,b);
  assert.notEqual(terrainSampler(island),second);
  assert.ok(c.index.array.every((n,i)=>n===b.index.array[i]));
});
