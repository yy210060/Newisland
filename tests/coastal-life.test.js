import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Matrix4, Vector3 } from 'three';
import { createBreeze } from '../src/breeze.js';
import { createCoastalLife } from '../src/coastal-life.js';
import { makeLandmarks } from '../src/models.js';
import { groundById } from '../src/islands.js';
import { places } from '../src/places.js';
import { shore } from '../src/terrain.js';
import { beachShore } from '../src/beach.js';
import { createOcean } from '../src/ocean.js';

test('breeze follows weather and can be disabled without changing the geometry', () => {
  const breeze = createBreeze();
  const shader = { uniforms: {}, vertexShader: '#include <project_vertex>' };
  breeze.material.onBeforeCompile(shader);
  assert.match(shader.vertexShader, /mvPosition.xz \+= breezeVector/);
  const wind = shader.uniforms.breezeVector.value;
  breeze.update(15, { windDirection: 90, wind: 7 }, false);
  assert.ok(wind.x < 0 && Math.abs(wind.y) < 0.001);
  breeze.update(16, { windDirection: 90, wind: 35 }, true);
  assert.equal(wind.length(), 0);
});

test('rain rings only appear in wet weather, shared across shallow and offshore water', () => {
  const ocean = createOcean();
  const rain = ocean.mesh.material.uniforms.rain;
  assert.equal(rain, ocean.coastMaterial.uniforms.rain);
  ocean.weather({ rain: 5 }, true);
  assert.ok(rain.value > 0 && rain.value <= 1);
  ocean.weather({}, false);
  assert.equal(rain.value, 0);
});

test('wildlife stays out of overview and night, insects shelter in rain, and paused poses are stable', () => {
  const life = createCoastalLife([]);
  const campus = groundById.get('soochow');
  const insects = life.group.getObjectByName('garden-pollinators');
  life.update(1, campus, 1, false, false);
  assert.equal(life.group.visible, false);
  life.update(1, campus, 4, true, false);
  assert.equal(life.group.visible, false);
  life.update(1, campus, 4, false, false);
  assert.ok(insects.count > 0);
  const snapshot = insects.instanceMatrix.array.slice();
  life.update(1, campus, 4, false, false);
  assert.deepEqual(insects.instanceMatrix.array, snapshot);
  life.update(2, campus, 4, false, false);
  assert.notDeepEqual(insects.instanceMatrix.array, snapshot);
  life.update(3, campus, 4, false, true);
  assert.equal(insects.visible, false);
});

test('fish stay off adjacent shores and gulls avoid occupied lots through a full flight', () => {
  const posts = [];
  makeLandmarks(() => {}, posts);
  const life = createCoastalLife(posts);
  const point = new Vector3(),
    matrix = new Matrix4();
  const fish = life.group.getObjectByName('inshore-shoals');
  const birds = life.group.getObjectByName('coastal-gulls');
  let fishSeen = false,
    gullSeen = false;
  for (const g of groundById.values()) {
    const lots = places.filter((place) => place.island === g.id);
    for (let i = 0; i < 155; i++) {
      life.update(i / 5, g, 3, false, false);
      for (const batch of life.group.children) assert.ok(batch.count <= batch.instanceMatrix.count);
      for (let j = 0; j < fish.count; j++) {
        fishSeen = true;
        fish.getMatrixAt(j, matrix);
        point.setFromMatrixPosition(matrix);
        const x = point.x - g.x,
          z = (point.z - g.z) / g.along;
        let bank = shore(Math.atan2(z, x), g.radius, g.seed) * 1.075;
        if (g.biome === 'beach') bank = beachShore(bank, x, 1.075);
        assert.ok(Math.hypot(x, z) > bank, g.id);
      }
      for (let j = 0; j < birds.count; j++) {
        gullSeen = true;
        birds.getMatrixAt(j, matrix);
        point.setFromMatrixPosition(matrix);
        if (point.y > 5.6) continue;
        for (const lot of lots)
          assert.ok(
            Math.abs(point.x - g.x - lot.local[0]) > lot.size[0] / 2 + 0.15 ||
              Math.abs(point.z - g.z - lot.local[1]) > lot.size[1] / 2 + 0.15,
            lot.id
          );
      }
    }
  }
  assert.ok(fishSeen && gullSeen);
});
