import assert from 'node:assert/strict';
import test from 'node:test';
import { groundById } from '../src/islands.js';
import { paintFootways } from '../src/path-junctions.js';
import { promenade } from '../src/promenade.js';
import { relief } from '../src/relief.js';
import { scooterReserve } from '../src/scooter-reserve.js';
import { terraceGrades } from '../src/terrace-grade.js';
import { terraceBase, terraces } from '../src/terraces.js';
import { elevation, terrainSampler } from '../src/terrain.js';

test('banks meet the native grade without piling terrain onto the stone deck', () => {
  for (const [id, t] of Object.entries(terraces)) {
    const island = groundById.get(t.island);
    const [x,z,w,d] = t.lot;
    const added = (u,v) => elevation(u,v,island) - terraceBase - relief(t.island,u,v);
    assert.ok(Math.abs(added(x,z) - (t.rise - .06)) < 1e-6, id);
    for (const [a,b,dx,dz] of [[x-w/2,z,-1,0], [x+w/2,z,1,0], [x,z-d/2,0,-1]]) {
      let previous = t.rise;
      for (let i = -8; i <= 20; i++) {
        const y = added(a+dx*i/10,b+dz*i/10);
        assert.ok(y >= -1e-6 && y <= previous + 1e-6, id);
        previous = y;
      }
      assert.ok(previous < 1e-6, id);
    }
    assert.ok(added(x,z-d/2-.1) > .01, id);
    assert.ok(added(x,z+d/2) < 1e-6, id);
  }
});

test('terraces on the same island share native ground and leave high ridges outside their lots intact', () => {
  const site = { island:'test', lot:[0,0,5,3], rise:.4 };
  const grades = terraceGrades({ a:site, b:{...site, lot:[8,0,5,3], rise:.3, bank:{back:1.6}} });
  const sample = (x,z,h) => grades.get('test').reduce((y,grade) => grade(x,z,y), h);
  assert.ok(sample(0,0,1.2) < site.rise);
  assert.ok(sample(8,0,.14) > .2);
  assert.ok(sample(8,-2.65,0) > 0);
  assert.equal(sample(4,-5,1.2), 1.2);
});

for (const [id,t] of Object.entries(terraces)) {
  test(id + ' keeps rendered shoulders off paved paths, their borders and reserved lanes', () => {
    const island = groundById.get(t.island);
    const [x,z,w,d] = t.lot;
    const side = 512, extent = 1.34 * island.radius * Math.max(1,island.along);
    const mask = new Uint8Array(side*side*4);
    paintFootways(mask, side, extent, promenade(island).walks);
    const lane = scooterReserve(island.id);
    const surface = terrainSampler(island);
    let samples = 0;
    for (let row = 0; row < side; row++) {
      const v = ((row+.5)/side*2-1)*extent;
      if (v < z-d/2-2 || v > z+d/2+.25) continue;
      for (let col = 0; col < side; col++) {
        const u = ((col+.5)/side*2-1)*extent;
        if (Math.abs(u-x) > w/2+2) continue;
        const road = mask[(row*side+col)*4+3] >= 128;
        const reserved = lane && Math.abs(u-lane.local[0]) <= lane.size[0]/2 &&
          Math.abs(v-lane.local[1]) <= lane.size[1]/2;
        if (!road && !reserved) continue;
        samples++;
        const height = surface(u,v);
        // The bridge mask extends offshore over the lower wall. On land
        // both the analytic grade and its triangles must leave the path free.
        assert.equal(elevation(u,v,island), terraceBase);
        assert.ok(height <= terraceBase + 1e-4, JSON.stringify({id,u,v,height}));
      }
    }
    assert.ok(samples > 0);
    for (let i = 0; i <= 20; i++) for (let j = 0; j <= 12; j++) {
      const y = surface(x+(i/20-.5)*w,z+(j/12-.5)*d);
      assert.ok(y < terraceBase + t.rise - .05);
    }
  });
}
