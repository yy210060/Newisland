import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3 } from 'three';
import { residents } from '../src/citizens.js';
import { dailyPosition } from '../src/daily-activity.js';
import { groundById } from '../src/islands.js';
import { checkoutOffset, dueEvents, residentPhase, residentSchedule, shopState, villageOpening } from '../src/life-data.js';
import { buildingAccess, placesById } from '../src/places.js';
import { buildVillagePlace } from '../src/village-art.js';
import { villageShopPlan } from '../src/village-layout.js';

const store = placesById.get('village-store');
const island = groundById.get(store.island);
const [storeX, storeZ] = store.local;
const { opening, goods, register, prep, tea, stools } = villageShopPlan;
const local = point => [point.x - island.x - storeX, point.z - island.z - storeZ];
const epoch = villageOpening - 960_000;
const period = villageOpening + 960_000;
const footClearance = .28;

function distanceToFixture(x, z, fixture) {
  return Math.hypot(Math.max(0, Math.abs(x - fixture.x) - fixture.width / 2),
    Math.max(0, Math.abs(z - fixture.z) - fixture.depth / 2));
}

test('the village store has a real unobstructed entrance and a viewable interior', () => {
  assert.ok(store.interior);
  const parts = [];
  buildVillagePlace({ part: (...part) => parts.push(part), lamp() {} }, store);
  const [doorX, doorY, doorZ] = buildingAccess(store).door;
  const front = storeZ + store.size[1] * .5;
  for (const [, x, y, z, w, h, d] of parts) {
    if (y + h * .5 <= doorY + .035 || y - h * .5 >= doorY + opening.height) continue;
    const crossesDoorway = Math.abs(x - doorX) < (w + opening.width - .02) * .5 &&
      z - d * .5 < doorZ && z + d * .5 > front - .15;
    assert.ok(!crossesDoorway, [x, y, z, w, h, d].join(','));
  }
});

test('the village store has clear timed routes for shifts, shopping, seats and in-place transfers', () => {
  const people = residents.map((person, index) => ({ person, index })).filter(({ person }) => person.shop === store.id);
  const point = new Vector3();
  const fixtures = [goods, register, prep, tea];
  let visits = 0;
  for (let step = 0; step < 480_000; step += 185) {
    const now = period + step;
    const stationary = [];
    for (const { person, index } of people) {
      const state = residentPhase(person, index, epoch, now);
      if (state.destination !== store.id) continue;
      const pose = dailyPosition(state, 0, now, null, index, point);
      if (!pose) continue;
      visits++;
      const [x, z] = local(point);
      for (const fixture of fixtures) assert.ok(distanceToFixture(x, z, fixture) > footClearance, [person.id, state.phase, x, z]);
      if (Math.abs(z - store.size[1] / 2) < .08) assert.ok(Math.abs(x) + footClearance < opening.width * .5);
      if (pose === 'sit') assert.ok(stools.some(([px, pz]) => Math.hypot(x - px, z - pz) < .01));
      const duration = state.endsAt - state.startsAt;
      const fraction = (now - state.startsAt) / duration;
      if (pose === 'sit' || pose === 'working' || state.from === store.id && state.phase.startsWith('commute-') && fraction > .24 && fraction < .76) {
        for (const [otherX, otherZ] of stationary) assert.ok(Math.hypot(x - otherX, z - otherZ) > .48);
        stationary.push([x, z]);
      }
    }
  }
  assert.ok(visits > 1000);
});

test('an entire store-worker day uses the new indoor roles with the same checkout and wages', () => {
  const index = residents.findIndex(person => person.id === 'resident-41');
  const person = residents[index];
  const { span } = residentSchedule(person);
  const states = {};
  for (let step = 0; step <= span; step += 250) {
    const state = residentPhase(person, index, epoch, period + step);
    states[state.phase] ??= state;
  }
  assert.equal(states.work.destination, store.id);
  assert.equal(states.shop.destination, store.id);
  assert.equal(states.hobby.destination, store.id);
  assert.match(shopState(states.shop, states.shop.startsAt).label, /紅瓦村店/);
  const point = new Vector3();
  for (const [phase, pose, elapsed] of [
    ['work', 'working', 20_000], ['shop', 'working', checkoutOffset - 250], ['hobby', 'sit', 14_000]
  ]) {
    const state = states[phase];
    assert.equal(dailyPosition(state, 0, state.startsAt + elapsed, null, index, point), pose);
    const [x, z] = local(point);
    assert.ok(Math.abs(x) < store.size[0] * .5 && Math.abs(z) < store.size[1] * .5);
  }
  const workPay = dueEvents(epoch, states.work.startsAt, states.work.endsAt)
    .filter(event => event.resident === person.id && event.kind === 'shift');
  const checkout = dueEvents(epoch, states.shop.startsAt, states.shop.endsAt)
    .filter(event => event.resident === person.id && event.kind === 'shop');
  assert.deepEqual(workPay.map(event => [event.place, event.amount]), [[store.id, person.job.wage]]);
  assert.deepEqual(checkout.map(event => [event.place, event.amount, event.at]), [[store.id, -states.shop.productPrice, states.shop.startsAt + checkoutOffset]]);
});
