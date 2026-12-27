import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { inset } from '../src/islands.js';
import { islandFootways } from '../src/routes.js';
import { distanceToFootway } from '../src/outdoor-paths.js';
import { plazaScreenPlot } from '../src/streetscape-plan.js';
import { elevation, makeTerrain, terrainSampler } from '../src/terrain.js';
import { forumPlot } from '../src/forum-terrace.js';
import { terraceBase } from '../src/terraces.js';

const [x,z] = forumPlot.local;
const point = (r,a) => [x+r*Math.cos(a), z+r*Math.sin(a)];

test('the recessed forum is part of the real paving, level at the rim, with a continuous 1:12 or gentler ramp', () => {
  const height = terrainSampler(inset);
  assert.ok(Math.abs(height(x,z)-(terraceBase-.24)) < 1e-5);
  for (let i=0; i<127; i++) {
    const angle = i*Math.PI*2/127;
    assert.ok(Math.abs(height(...point(1.93,angle))-terraceBase) < 1e-5);
    for (const r of [.72,.922,.965,1.35,1.62,1.89]) {
      const p = point(r,angle);
      assert.ok(Math.abs(height(...p)-elevation(...p,inset)) < 1e-5);
    }
  }
  for (const r of [.96,1.15,1.41,1.65,1.85]) {
    let prior = terraceBase;
    for (let i=1; i<=192; i++) {
      const h = height(...point(r,i*Math.PI/192));
      assert.ok(prior >= h && prior-h <= r*Math.PI/192/12);
      prior = h;
    }
    assert.ok(Math.abs(prior-height(x,z)) < 1e-5);
  }
});

test('two rising seat banks and the central sculpture leave the ramp, landing, ferry walk and LED supports clear', () => {
  const ground = makeTerrain(inset);
  const court = ground.getObjectByName('想法廣場・對話小劇場');
  assert.ok(court?.isMesh && !Array.isArray(court.material));
  // Double-sided materials would hide an inverted ramp from a hit test,
  // but it would light up as a dark disk instead of matching the plaza.
  const {index, groups, attributes:{position}} = ground.children[0].geometry;
  const a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let i=groups[1].start; i<index.count; i+=3) {
    a.fromBufferAttribute(position,index.getX(i));
    if (Math.hypot(a.x-x,a.z-z) > 1.9) continue;
    b.fromBufferAttribute(position,index.getX(i+1)).sub(a);
    c.fromBufferAttribute(position,index.getX(i+2)).sub(a);
    assert.ok(b.cross(c).y > 0);
  }
  court.updateMatrix();
  court.updateMatrixWorld();
  const ray = new Raycaster(new Vector3(),new Vector3(0,-1,0));
  const hit = (radius,angle) => {
    const [a,b] = point(radius,angle);
    ray.ray.origin.set(a,6,b);
    return ray.intersectObject(court)[0]?.point.y;
  };
  const lower = hit(1.13,4.68), upper = hit(1.59,4.68);
  assert.ok(lower > terraceBase && upper > lower+.20);
  assert.ok(court.geometry.attributes.position.count < 10000);
  for (let i=0; i<=48; i++) {
    for (const r of [1,1.4,1.82]) assert.equal(hit(r,i*Math.PI/48), undefined);
  }
  for (const r of [.74,.94,1.15,1.40,1.70]) assert.equal(hit(r,Math.PI+.18),undefined);
  for (const [a,b] of islandFootways(inset.id)) {
    assert.ok(distanceToFootway(x+inset.x,z+inset.z,a,b) > 1.92+.88);
  }
  const [u,v] = plazaScreenPlot.local, [w,d] = plazaScreenPlot.size;
  assert.ok(Math.hypot(Math.max(0,Math.abs(x-u)-w/2),Math.max(0,Math.abs(z-v)-d/2)) > 1.92);
});
