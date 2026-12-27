import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundById } from '../src/islands.js';
import { groundContacts } from '../src/ground-contact.js';
import { placesById } from '../src/places.js';
import { seatsFor } from '../src/seat-layout.js';

function fixtures(island) {
  const parts = [];
  groundContacts(island, (x,z,w,d,yaw,round) => {
    assert.ok([x,z,w,d,yaw].every(Number.isFinite) && w > 0 && d > 0, island.id);
    parts.push({x,z,w,d,yaw,round});
  });
  return parts;
}

test('public fixtures cast bounded, reproducible contact shadows', () => {
  for (const island of groundById.values()) {
    const parts = fixtures(island);
    assert.deepEqual(parts, fixtures(island));
  }
});

test('reading garden and sensory park shade the actual seats but keep the aisle clear', () => {
  for (const id of ['garden','park']) {
    const place = placesById.get(id);
    const parts = fixtures(groundById.get(place.island));
    const [px,pz] = place.local;
    const shaded = (x,z) => parts.some(p => {
      const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
      const u = x + px - p.x, v = z + pz - p.z;
      return Math.abs(c*u-s*v) <= p.w/2 && Math.abs(s*u+c*v) <= p.d/2;
    });
    for (const [x,z] of seatsFor(id,...place.size)) assert.ok(shaded(x,z), id);
    for (let x = -1.8; x < 1.8; x += .05) assert.equal(shaded(x,.33), false, id);
  }
});
