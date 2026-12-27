import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { residents } from '../src/citizens.js';
import { dailyPosition, seatOf } from '../src/daily-activity.js';
import { groundById } from '../src/islands.js';
import { placesById } from '../src/places.js';
import { recreationFurniture } from '../src/recreation-art.js';

function fixtures(place) {
  const parts = [];
  const part = (shape,x,y,z,w,h,d) => parts.push({ shape,x,y,z,w,h,d });
  recreationFurniture({part, lamp: (...args) => part('lamp', ...args)}, place);
  return parts;
}

test('seated visitors can approach all reading and music seats from the open aisle', () => {
  for (const id of ['garden', 'park']) {
    const place = placesById.get(id);
    const island = groundById.get(place.island);
    const parts = fixtures(place);
    const visitors = residents.filter(p => p.hobby === id);
    assert.equal(visitors.length, 3);
    assert.ok(parts.some(p => p.shape === 'lamp'));
    const occupied = new Set();
    for (const person of visitors) {
      const state = {id: person.id, phase: 'hobby', destination: id, startsAt: 0, endsAt: 38000};
      const seat = seatOf(state);
      const end = seat.path.at(-1).clone().sub(new Vector3(island.x, 0, island.z));
      occupied.add(end.x);
      assert.ok(parts.some(p => p.shape === 'box' && p.w > .8 && Math.abs(p.x-end.x) < .01 &&
        Math.abs(p.z-end.z) < .06 && Math.abs(p.y-1.85) < .02));
      for (let ms = 0; ms <= 5000; ms += 50) {
        const pos = new Vector3();
        dailyPosition(state, ms/1000, ms, {}, 0, pos);
        for (const p of parts) {
          // Allow contact with the seat itself, but not plants, shelves or instruments.
          if (p.y-p.h/2 >= 3.08 || (p.z > place.local[1]+.6 && p.y+p.h/2 <= 2.18)) continue;
          const dx = Math.max(0, Math.abs(p.x+island.x-pos.x)-p.w/2);
          const dz = Math.max(0, Math.abs(p.z+island.z-pos.z)-p.d/2);
          assert.ok(Math.hypot(dx,dz) >= .24, id+' '+person.id+' '+ms);
        }
      }
    }
    assert.equal(occupied.size, 3);
  }
});

test('both nets meet their rims and the shooting target stays over the right basket', () => {
  const place = placesById.get('court');
  const [x,z] = place.local;
  const parts = fixtures(place);
  const nets = parts.filter(p => p.shape === 'basketNet');
  const rims = parts.filter(p => p.shape === 'hoop');
  assert.equal(nets.length, 2);
  assert.equal(rims.length, 2);
  for (const side of [-1,1]) {
    const targetX = x + side*(place.size[0]/2-.72);
    const rim = rims.find(p => Math.abs(p.x-targetX) < .001 && p.z === z);
    assert.ok(rim && Math.abs(rim.y - 2.94) < .001);
    assert.ok(nets.some(p => p.x === rim.x && p.z === z && Math.abs(p.y+p.h/2-rim.y) < .01));
  }
  for (const p of parts) assert.ok(Math.abs(x-p.x)-p.w/2 >= 1.5);
});
