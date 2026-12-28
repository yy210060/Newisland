import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { groundHeight, roadPosition } from '../src/okinawa.js';
import { northHill } from '../src/north-hill-site.js';
import { addHillLift, approachPoint, liftPosition, northHillBuilding } from '../src/north-hill.js';
import { setNightLights } from '../src/night-lighting.js';
import { villageStaff } from '../src/village-duties.js';

const { stair, deck, west, east, back, front, liftZ } = northHill;

test('the approach stays above the terrain and meets the inside curb without entering the driving lane', () => {
  const road = Array.from({length: 1200}, (_, i) => roadPosition(i / 1200));
  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const [x, , z] = approachPoint(0, t);
    const gap = Math.min(...road.map(p => Math.hypot(p.x - x, p.z - z)));
    assert.ok(gap > 1.03 && gap < 1.15, String(gap));
    assert.deepEqual(approachPoint(1, t), [stair.start, stair.base, z]);
    for (let j = 0; j <= 32; j++) {
      const [a, h, b] = approachPoint(j / 32, t);
      assert.ok(h > groundHeight(a, b));
    }
  }
});

test('the wooden deck clears the summit, all footings meet the slope and the ranger stands on the deck', () => {
  const pieces = [];
  const mesh = northHillBuilding({ part: (...args) => pieces.push(args), lamp() {} });
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  for (let x = west; x < east; x += .1) {
    for (let z = back; z < front; z += .1) assert.ok(groundHeight(x,z) < deck - .122);
  }
  const footings = pieces.filter(part => part[7] === '#8b8376');
  assert.ok(footings.length > 0);
  for (const [,x,y,z,,h] of footings) {
    const surface = groundHeight(x, z);
    assert.ok(y - h / 2 < surface && y + h / 2 >= surface, [x, z].join(','));
  }
  const ranger = villageStaff.find(p => p.island === 'okinawa' && p.role === 'ranger');
  assert.equal(ranger.job.y, deck);
  assert.ok(ranger.x > west && ranger.x < east && ranger.z > back && ranger.z < front);
});

test('the inclined lift docks level at both ends, reverses smoothly and parks with reduced motion', () => {
  const lower = liftPosition(0), upper = liftPosition(15);
  assert.equal(lower[1], stair.base);
  assert.equal(upper[1], deck);
  assert.ok(Math.abs(lower[0] - .817 / 2 - stair.start) < .01);
  assert.ok(Math.abs(upper[0] + .817 / 2 - stair.end) < .01);
  assert.deepEqual(liftPosition(7), lower);
  assert.deepEqual(liftPosition(22), upper);
  assert.deepEqual(liftPosition(30), lower);
  for (let i = 1; i <= 128; i++) {
    const t = 7 + i / 16;
    const [x, y, z] = liftPosition(t);
    assert.equal(z, liftZ);
    assert.ok(z - .366 > stair.z + stair.width / 2);
    assert.ok(y - .122 > groundHeight(x + .41, z - .366));
    const rise = y - liftPosition(t - 1 / 16)[1];
    assert.ok(rise > 0 && rise < .051);
    assert.deepEqual(liftPosition(37 - t), [x, y, z]);
    assert.deepEqual(liftPosition(t, true), lower);
  }
});

test('the deck and stair lights follow the day/night switch without hiding the lift', () => {
  const group = new Group();
  addHillLift(group, { part() {}, build: () => new Group() });
  const lights = group.getObjectByName('north-hill-lanterns');
  assert.equal(lights.visible, false);
  for (const on of [true, false]) {
    setNightLights(group, on);
    assert.equal(lights.visible, on);
    assert.equal(group.getObjectByName('north-hill-lift').visible, true);
  }
});
