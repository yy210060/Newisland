import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { ranges, okinawa } from '../src/islands.js';
import { makeTerrain, terrainSampler, elevation } from '../src/terrain.js';

test('indexed ground heights match downward raycasts at cell boundaries, slopes and shoreline', () => {
  const probe = new Raycaster(new Vector3(),new Vector3(0,-1,0));
  for (const island of [okinawa,...ranges]) {
    const sample = terrainSampler(island);
    const mesh = makeTerrain(island).children[0];
    for (const [x,z] of [[0,0],[-2,4],[6,-6],[-7.51,1.32],[.03,-2.92],[island.radius,0],[42,42]]) {
      probe.ray.origin.set(x,50,z);
      const height = probe.intersectObject(mesh,false)[0]?.point.y ?? elevation(x,z,island);
      assert.ok(Math.abs(sample(x,z)-height) < 1e-6, island.id + ' at ' + x + ',' + z);
    }
  }
});
