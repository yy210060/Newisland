import { terraces, terraceBase } from '../src/terraces.js';
import { placesById } from '../src/places.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Vector3 } from 'three';
import { makeLandmarks } from '../src/models.js';
import { groundById } from '../src/islands.js';
import { layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { makeBridges } from '../src/bridges.js';
import { makeStreetLights } from '../src/street-lights.js';
import { setNightLights } from '../src/night-lighting.js';
import { pathStuds } from '../src/night-streets.js';
import { shore } from '../src/terrain.js';

test('lanterns leave paths and landings clear, and every inhabited island has lights on land', () => {
  const posts = [];
  makeLandmarks(() => {}, posts);
  let markers = 0;
  for (const g of groundById.values()) {
    const lamps = posts.filter(p => p.island === g.id);
    const studs = pathStuds(g, lamps);
    markers += studs.length;
    const safe = layoutConstraints(g);
    assert.ok(lamps.length + studs.length >= 2, g.id);
    if (g.id === 'transitional-justice') {
      assert.equal(studs.length, 0);
      assert.ok(lamps.every(p => p.height < 1));
    }
    for (const lamp of lamps) {
      assert.ok(publicPlotFits(g, [...lamp.local, ...lamp.size], safe), g.id);
      assert.ok(Number.isFinite(lamp.y));
    }
    for (const stud of studs) {
      const x = stud.x - g.x, z = (stud.z - g.z) / g.along;
      assert.ok(Number.isFinite(stud.y));
      assert.ok(Math.hypot(x,z) < shore(Math.atan2(z,x),g.radius,g.seed) * .97, g.id);
    }
  }
  const { railLights } = makeBridges();
  const { group, focus } = makeStreetLights(posts, railLights);
  const halo = group.getObjectByName('aerial-lantern-glow');
  assert.equal(halo.count, posts.length + markers + railLights.length);
  assert.equal(halo.material.depthWrite, false);
  assert.ok(halo.material.depthTest);
  const points = group.children.filter(node => node.isPointLight);
  assert.equal(points.length, 4);
  for (const night of [true,false]) {
    setNightLights(group, night);
    focus(new Vector3(), night, true);
    assert.equal(halo.visible, night);
    assert.equal(points.some(light => light.intensity > 0), night);
  }
});

test('raised entrances light the upper platform and keep stair markings clear', () => {
  const { group, focus } = makeStreetLights([], []);
  const lights = group.children.filter(node => node.isPointLight);
  for (const [id,t] of Object.entries(terraces)) {
    if (!placesById.has(id)) continue;
    const island = groundById.get(t.island);
    const door = new Vector3(island.x+t.x,terraceBase+t.rise,island.z+t.door);
    focus(door,true,true);
    const point = lights[0].position;
    assert.ok(lights[0].intensity > 0 && lights[0].intensity < 10, id);
    assert.ok(Math.abs(point.x-door.x)<.001 && point.y>door.y+1.4, id);
    assert.ok(point.z>door.z && point.z<island.z+t.top-.25, id);
  }
});
