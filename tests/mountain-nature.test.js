import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { alpineGrowth, ridgeMist } from '../src/alpine-landscape.js';
import { ranges } from '../src/islands.js';
import { terrainSampler } from '../src/terrain.js';
import { mountainWater } from '../src/mountain-water.js';
import { cloudDrift } from '../src/weather-light.js';
import { streetSun } from '../src/atmosphere.js';

test('Wulai streams follow the rendered bed and descend into the gorge with one clock', () => {
  const at = terrainSampler(ranges.find(range => range.profile === 'shamao'));
  const group = new Group();
  mountainWater({ part() {} }, group, at, () => {});
  for (const name of ['wulai-waterfall', 'wulai-nanshi-river']) {
    const mesh = group.getObjectByName(name);
    const { position, uv } = mesh.geometry.attributes;
    assert.equal(mesh.material.uniforms.time, group.userData.waterfall.time);
    assert.equal(mesh.material.uniforms.night, group.userData.waterfall.night);
    let last = Infinity;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      const depth = y - at(position.getX(i), position.getZ(i));
      assert.ok(depth > .05 && depth < .55, name + ' stays against the bed');
      if (uv.getX(i) !== 0) continue;
      assert.ok(y < last, name + ' centre line never flows uphill');
      last = y;
    }
    assert.ok(last > 1.7 && last < 2.1);
  }
});

test('mountain forests, scrub and rocks use distinct elevations and respect reserved land', () => {
  const profiles = {};
  for (const island of ranges) {
    const place = () => {
      const parts = [];
      alpineGrowth({ part: (...args) => parts.push(args) }, island,
        [{ local: [0, 0], size: [6, 6] }], at);
      return parts;
    };
    const at = terrainSampler(island);
    const parts = place();
    assert.deepEqual(parts, place());
    assert.ok(parts.length < 540);
    assert.ok(parts.some(([shape]) => shape === 'ridgeStone'));
    for (const [, x, y, z, w] of parts) {
      assert.ok(Number.isFinite(y));
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) >= 3 + w / 2, island.profile);
    }
    profiles[island.profile] = parts.filter(([shape]) => shape === 'pine').length;
  }
  assert.ok(profiles.tashan > profiles.qixing && profiles.tashan > profiles.shamao);
  assert.ok(profiles.hehuan < profiles.qixing);
});

test('mist shares weather and daylight and does not intercept clicks or write depth', () => {
  for (const island of ranges) {
    const mist = ridgeMist(island);
    assert.equal(mist.material.uniforms.cloudDrift, cloudDrift);
    assert.equal(mist.material.uniforms.streetSun, streetSun);
    assert.equal(mist.material.depthWrite, false);
    assert.equal(mist.material.transparent, true);
    const hits = [];
    mist.raycast(null, hits);
    assert.deepEqual(hits, []);
  }
});
