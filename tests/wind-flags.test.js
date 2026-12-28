import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createBreeze } from '../src/breeze.js';
import { createOcean } from '../src/ocean.js';
import { makeMarineScenery } from '../src/marine-scenery.js';
import { makeWindFlags } from '../src/wind-flags.js';

test('a changing wind bends the cloth while its hoist stays fixed', () => {
  const flags = makeWindFlags();
  const head = flags.group.getObjectByName('wind-flag-1').children.at(-1);
  const points = head.children[0].geometry.getAttribute('position');
  const [x, y, z] = points.array.slice(0, 3);
  const initialFreeEnd = points.getY(22);
  flags.weather({ wind: 19, windDirection: 90 });
  flags.update(1.25, false);
  assert.ok(points.array.every(Number.isFinite));
  assert.deepEqual(Array.from(points.array.slice(0, 3)), [x, y, z]);
  assert.ok(points.getY(22) > initialFreeEnd);
  assert.equal(head.rotation.y, -Math.PI);
  flags.update(1.6, true);
  const reducedEnd = points.getZ(22);
  flags.update(2.4, true);
  assert.equal(points.getZ(22), reducedEnd);
});

test('meteorological bearings agree on land and water, with rotors facing into the wind', () => {
  const flags = makeWindFlags(), ocean = createOcean(), breeze = createBreeze(), marine = makeMarineScenery(98);
  const crest = marine.group.getObjectByName('ukiyo-e-wave-crests');
  const turbine = marine.group.getObjectByName('offshore-turbine-1').children.at(-1);
  const shaders = [breeze.material, breeze.fabric].map(surface => {
    const shader = { uniforms: {}, vertexShader: '#include <project_vertex>' };
    surface.onBeforeCompile(shader);
    return shader.uniforms;
  });
  assert.equal(shaders[0].gustFront, shaders[1].gustFront);
  for (const [windDirection,x,z] of [[0,0,1],[90,-1,0],[180,0,-1],[270,1,0]]) {
    const data = { windDirection, wind: 13 };
    flags.weather(data);
    breeze.update(2, data, false);
    marine.weather(data);
    ocean.weather(data, false);
    const direction = new Vector3(x,0,z), matrix = new Matrix4();
    crest.getMatrixAt(0,matrix);
    assert.ok(new Vector3(0,0,1).transformDirection(matrix).dot(direction) > .999);
    assert.ok(new Vector3(0,0,1).applyQuaternion(turbine.quaternion).dot(direction) < -.999);
    for (const flag of flags.group.children)
      assert.ok(new Vector3(1,0,0).applyQuaternion(flag.children.at(-1).quaternion).dot(direction) > .999);
    for (const vec of [ocean.mesh.material.uniforms.wind.value, ...shaders.map(s => s.breezeVector.value)])
      assert.ok((vec.x*x + vec.y*z) / vec.length() > .999);
  }
});

test('gusts preserve cloth length and pinned seams; calm and reduced motion halt updates', () => {
  const flags = makeWindFlags();
  const grids = flags.group.children.map(f => f.children.at(-1).children[0].geometry.attributes.position);
  const initial = grids[0].array.slice();
  flags.weather({ wind: 12, windDirection: 13 });
  flags.update(3, false);
  assert.equal(new Set(grids.map(g => g.getZ(22))).size, grids.length);
  for (const grid of grids) {
    const a = new Vector3(), b = new Vector3();
    for (let i = 0; i < grid.count; i++) {
      a.fromBufferAttribute(grid,i);
      if (i % 23 === 0) assert.ok(a.equals(b.fromArray(initial,i*3)));
      else assert.ok(Math.abs(a.distanceTo(b.fromBufferAttribute(grid,i-1))-1.46/22) < .000001);
    }
  }
  for (const [wind, reduced] of [[0,false],[19,true]]) {
    flags.weather({ wind });
    flags.update(1,reduced);
    const version = grids[0].version;
    flags.update(31,reduced);
    assert.equal(grids[0].version, version);
  }
});
