import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Group } from 'three';
import { atmosphere } from '../src/atmosphere.js';
import { skyState } from '../src/sky-clock.js';
import { createSky, createOcean } from '../src/ocean.js';
import { nightBatch, windowSchedule } from '../src/night-lighting.js';

const forecast = { cloud: 12, sunrise: '2026-11-25T06:30', sunset: '2026-11-25T17:30' };
const at = (time, manual = null) => skyState(Date.parse('2026-11-25T' + time + '+08:00'), forecast, manual);

test('Taipei dawn mist, warm dusk, midday shadows and weather overrides are distinct', () => {
  const dawn = atmosphere(at('06:35'), forecast);
  const noon = atmosphere(at('12:00'), forecast);
  const dusk = atmosphere(at('17:25'), forecast);
  const rain = atmosphere(at('17:25'), { ...forecast, code: 61 });
  assert.ok(dawn.mist > dusk.mist && dusk.mist > noon.mist);
  assert.ok(dusk.slope < noon.slope && dusk.direct.g < noon.direct.g);
  assert.ok(dusk.warmth > .75 && rain.warmth < .4 && rain.wet && !dusk.wet);
  assert.equal(atmosphere(at('17:25', true)).dark, 1);
  assert.equal(atmosphere(at('17:25', false)).warmth, 0);
});

test('land and ocean light agree across the sun and moon handoff', () => {
  const sky = createSky(), ocean = createOcean();
  for (const [before, after] of [['06:29:59', '06:30:00'], ['17:29:59', '17:30:00']]) {
    const directions = [];
    for (const time of [before, after]) {
      const state = at(time), air = atmosphere(state, forecast);
      sky.update(state, forecast, air);
      ocean.sky(state, sky.direction, sky.horizon, air);
      directions.push(sky.direction.clone());
      const u = ocean.mesh.material.uniforms;
      assert.ok(u.skyline.value.equals(air.horizon) && u.lightTint.value.equals(air.direct));
      assert.ok(Math.abs(u.dark.value - .5) < .001);
      assert.equal(ocean.coastMaterial.uniforms.warmth.value, air.warmth);
    }
    assert.ok(directions[0].distanceTo(directions[1]) < .002);
  }
});

test('only opted-in facade windows vary, and a fixed clock gives stable luminance', () => {
  const root = new Group();
  const batch = nightBatch(Array.from({ length: 15 }, (_, x) => ({ x, y: 1, z: 0, w: .4, h: .5, d: .02 })));
  root.add(batch);
  batch.userData.windowPanes = Array.from({ length: 14 }, (_, i) => i);
  const read = () => [...batch.instanceColor.array];
  const original = read();
  const update = windowSchedule(root);
  update(0);
  const frozen = read();
  update(240);
  assert.notDeepEqual(read(), frozen);
  assert.deepEqual(read().slice(-3), original.slice(-3));
  update(0);
  assert.deepEqual(read(), frozen);
});
