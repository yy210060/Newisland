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
