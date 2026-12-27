import { test } from 'node:test';
import assert from 'node:assert/strict';
import { civicBuilding, mall } from '../src/architecture.js';
import { setArtLight, focusArtLight } from '../src/art-light.js';
import { materialFor } from '../src/materials.js';
import { groundById } from '../src/islands.js';
import { placesById, buildingAccess } from '../src/places.js';
import { buildInterior } from '../src/interior-art.js';

function record() {
  const parts = [], lamps = [];
  return {
    parts, lamps,
    part: (...args) => parts.push(args),
    lamp: (...args) => lamps.push(args),
    batches: () => new Set(parts.map(p => p[0] + ':' + (p[10] ?? 'paint'))).size
  };
}

test('glass switches cached day and night maps without recompiling a material', () => {
  const glass = materialFor('glass'), metal = materialFor('metal');
  const sea = glass.envMap, version = glass.version;
  const target = groundById.get('soochow');
  focusArtLight(target, true);
  const campus = glass.envMap, intensity = glass.envMapIntensity;
  assert.notEqual(campus, sea);
  assert.equal(campus, metal.envMap);
  setArtLight(true);
  assert.notEqual(glass.envMap, campus);
  assert.ok(glass.envMapIntensity < intensity);
  setArtLight(false);
  assert.equal(glass.envMap, campus);
  focusArtLight(target, false);
  assert.equal(glass.envMap, sea);
  assert.equal(glass.version, version);
  assert.equal(materialFor('glass'), glass);
});

test('civic windows, shopfront and sun fins keep the actual entrances clear without new batches', () => {
  for (const id of ['police', 'fire', 'tower']) {
    const place = placesById.get(id);
    const [x, z] = place.local, [w, d] = place.size;
    const [doorX, ground] = buildingAccess(place).door;
    const kit = record();
    if (id === 'tower') mall(kit, x, z, w, d);
    else civicBuilding(kit, x, z, w, d, id === 'fire');
    const front = z + d / 2;
    assert.ok(kit.batches() <= (id === 'tower' ? 5 : 4));
    const panes = kit.parts.filter(p => p[10] === 'glass' && p[3] >= front && p[2] > 3.4 && p[2] < 4.1);
    assert.ok(panes.length >= 5);
    for (const [, px, y, pz, width, height, depth] of kit.parts) {
      if (y - height/2 > ground + 1.34 || y + height/2 < ground + .03 || pz + depth/2 < front - .2) continue;
      assert.ok(Math.abs(px - doorX) - width / 2 > .48, id + ' entrance');
    }
  }
});

test('shop counter lighting stays above counters and away from the centre aisle', () => {
  for (const [id, limit] of [['tower', 8], ['market', 12]]) {
    const place = placesById.get(id);
    const kit = record();
    buildInterior(kit, place, 0, 0, [], () => {});
    assert.ok(kit.batches() <= limit);
    const strips = kit.lamps.filter(lamp => lamp[3] > 1);
    assert.equal(strips.length, 2);
    for (const [x, y, z, width] of strips) {
      assert.ok(Math.abs(x) - width / 2 > .8);
      assert.ok(kit.parts.some(([, px, py, pz, w, h, d]) => Math.abs(px - x) < .01 &&
        Math.abs(pz - z) < d / 2 && w > width && Math.abs(py - h / 2 - y) < .02));
    }
  }
});
