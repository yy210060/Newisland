import { test } from 'node:test';
import assert from 'node:assert/strict';
import { districtDesigns } from '../src/district-designs.js';
import { pavingParameters } from '../src/paving.js';
import { streetLayout } from '../src/street-layout.js';
import { village } from '../src/islands.js';

test('district paving profiles resolve both finishes and retain distinct layouts', () => {
  const profiles = new Set();
  for (const [name,,,, profile] of Object.values(districtDesigns)) {
    const { field, walk, axis, accent } = pavingParameters(profile);
    assert.ok(field >= 0 && walk >= 0, name);
    assert.match(accent, /^#[a-f0-9]{6}$/i);
    assert.ok(Math.abs(Math.hypot(...axis) * profile[3] - 1) < 1e-8, name);
    const key = JSON.stringify([field,walk,...axis]);
    assert.ok(!profiles.has(key), name);
    profiles.add(key);
  }
  assert.deepEqual(districtDesigns['beach-island'][4].slice(0,2), ['sand','sand']);
});

test('white sand lanes use the village route network including the bridge', () => {
  const { walks, vehicle } = streetLayout(village);
  assert.ok(walks.length > 1 && walks[0].lines.length >= 10);
  assert.ok(walks.every(w => w.width > 0 && w.lines.every(line => line.length >= 2)));
  assert.equal(vehicle,null);
});
