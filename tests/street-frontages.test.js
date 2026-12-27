import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { landmarkLots } from '../src/architecture.js';
import { streetArch, streetFrontage, cornerArcade, treeWell } from '../src/street-frontages.js';
import { groundById } from '../src/islands.js';
import { placesById } from '../src/places.js';
import { memorialId } from '../src/memorial.js';
import { streetLayout, overlapsCorridor } from '../src/street-layout.js';
import { elevation } from '../src/terrain.js';

function kit() {
  const parts = [];
  return { parts, part: (...args) => parts.push(args), lamp() {} };
}

function checkRoute(id, parts) {
  const island = groundById.get(id);
  const {protectedRoutes} = streetLayout(island);
  for (const [, x, y, z, w, h, d] of parts) {
    assert.ok([x, y, z, w, h, d].every(Number.isFinite) && Math.min(w, h, d) > 0);
    if (y - h/2 > elevation(x, z, island) + 1.45) continue;
    const corners = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>[x+a*w/2,z+b*d/2]);
    assert.ok(!protectedRoutes.some(route=>overlapsCorridor(corners,route)), id+' '+[x,y,z]);
  }
}

test('shop gallery and district awnings leave ground-level through routes clear', () => {
  const sites = [];
  for (const [id,[x,z,w,d]] of Object.entries(landmarkLots)) {
    const k = kit();
    streetFrontage(k, id, x, z+d/2, w);
    if (id === memorialId) {
      assert.equal(k.parts.length, 0);
      continue;
    }
    assert.ok(k.parts.length && k.parts.length < 50, id);
    checkRoute(id, k.parts);
    if (k.streetSigns) sites.push(id);
  }
  assert.deepEqual(sites.sort(), ['expression','labor']);
  const k = kit(), {island, local:[x,z], size:[w,d]} = placesById.get('tower');
  cornerArcade(k, x, z+d/2, w);
  checkRoute(island, k.parts);
  assert.equal(k.streetSigns.length, 1);
  assert.ok(k.parts.every(p=>p[0] === 'box'));
  assert.ok(k.parts.some(([,px,,pz,,,depth])=>px > x+w/2 && pz < z+d/2 && depth > 3));
});

test('each arch spans the opening with a high central crown and clear passage below', () => {
  const arch = new Mesh(streetArch,new MeshBasicMaterial());
  const height = x => new Raycaster(new Vector3(x,-1,0),new Vector3(0,1,0))
    .intersectObject(arch)[0].point.y;
  assert.ok(height(0) > .24 && height(.46) < 0);
  assert.ok(Math.abs(height(-.35) - height(.35)) < 1e-6);
  arch.material.dispose();
});

test('tree pits fit the reserved square and never rise above the old curb', () => {
  const k = kit();
  treeWell(k, {id:'soochow'}, 3, 1.65, -2);
  assert.equal(k.parts.length, 3);
  for (const [,x,y,z,w,h,d] of k.parts) {
    assert.ok(Math.max(Math.abs(x-3)+w*.54, Math.abs(z+2)+d*.54) < .58);
    assert.ok(y+h/2 < 1.80);
  }
});
