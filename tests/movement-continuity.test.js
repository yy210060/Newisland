import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { residents, animals, representatives } from '../src/citizens.js';
import { places, placesById, buildingAccess } from '../src/places.js';
import { groundById } from '../src/islands.js';
import { makeInterior } from '../src/models.js';
import { residencePath, residencePosition, residenceSleepPosition, walkLoop, footPath, pathDistance } from '../src/routes.js';
import { cycle, residentPhase } from '../src/life-data.js';
import { dailyPosition } from '../src/daily-activity.js';
import { createWalkers } from '../src/walkers.js';
import { createPetMovement } from '../src/pet-motion.js';
import { outingPosition } from '../src/travel-motion.js';
import { duckLap } from '../src/duck-schedule.js';

const firstResident = representatives.filter(p => !p.staticExhibit).length;
const epoch = Date.UTC(2026, 11, 1);

test('the final aisle to each bed is clear and connects to the sleeping pose', () => {
  for (const place of places.filter(p => p.interior)) {
    for (let floor = 0; floor < (place.floors || 1); floor++) {
      const occupants = residents.filter(r => r.home === place.id && r.floor === floor);
      if (!occupants.length) continue;
      const room = makeInterior(place, groundById.get(place.island), floor);
      room.updateMatrixWorld(true);
      for (const person of occupants) {
        const [a, b] = residencePath(floor, place.id, person.room).slice(-2);
        const ray = new Raycaster(a.clone().add(new Vector3(0, .25, 0)), b.clone().sub(a).normalize(), 0, a.distanceTo(b) - .45);
        assert.equal(ray.intersectObject(room).length, 0, person.id);
        const bed = residenceSleepPosition(floor, place.id, person.room, new Vector3());
        assert.ok(residencePosition(person, .999, new Vector3()).distanceTo(bed) < .001);
      }
    }
  }
});

test('cutaways hide other floors and restore their picking targets on exit', () => {
  const walkers = createWalkers({});
  const place = placesById.get('villa');
  const island = groundById.get(place.island);
  const people = [0, 1].map(floor => residents.find(r => r.home === place.id && r.floor === floor));
  const targets = people.map(p => walkers.targets.find(t => t.person === p));
  walkers.setLife({ epoch, states: people.map(p => ({ ...p, phase: 'sleep', startsAt: epoch, endsAt: epoch + cycle })) });
  walkers.setCutaway({ x: island.x + place.local[0], z: island.z + place.local[1], size: place.size,
    y: makeInterior(place, island, 0).userData.floorHeight });
  walkers.update(1, epoch + 1000);
  assert.deepEqual(targets.map(t => !!t.hidden), [false, true]);
  walkers.setCutaway(null);
  walkers.update(2, epoch + 2000);
  assert.ok(targets.every(t => !t.hidden));
});

test('sample a full routine for duplicate activity positions and entrance jumps', () => {
  for (let t = 0; t < cycle; t += 1000) {
    const now = epoch + cycle * 4 + t;
    const occupied = new Set();
    for (const [i, person] of residents.entries()) {
      const s = residentPhase(person, i, epoch, now);
      if (!['shop', 'work', 'hobby'].includes(s.phase)) continue;
      const v = new Vector3();
      if (!dailyPosition(s, t / 1000, now, {}, i + firstResident, v)) continue;
      const key = v.toArray().map(n => n.toFixed(4)).join(',');
      assert.ok(!occupied.has(key), person.id + ' at ' + s.destination + ' ' + t);
      occupied.add(key);
      if (now - s.startsAt < 1000) {
        const p = placesById.get(s.destination);
        const g = groundById.get(p.island);
        const door = new Vector3(...buildingAccess(p).door).add(new Vector3(g.x, 0, g.z));
        dailyPosition(s, t / 1000, s.startsAt, {}, i + firstResident, v);
        assert.ok(v.distanceTo(door) < .01, s.destination);
      }
    }
  }
});

test('ferry starts at the shop exit and leaves time for both walks', () => {
  const state = time => residentPhase(residents[8], 8, epoch, time, epoch);
  const now = state(epoch + 588263).startsAt;
  const prior = state(now - 1), trip = state(now);
  assert.equal(prior.phase, 'shop');
  assert.equal(trip.phase, 'duck-outing');
  const a = new Vector3(), b = new Vector3();
  dailyPosition(prior, 0, now - 1, {}, firstResident + 8, a);
  outingPosition(trip, now, {}, b);
  assert.ok(a.distanceTo(b) < .01);
  const { dock, from, until } = trip.outing;
  assert.ok(pathDistance(footPath('tower', 'duck-campus-pier')) <= 2 * (dock - from) / 1000);
  assert.ok(pathDistance(footPath('duck-campus-pier', trip.home)) <= 2 * ((until - dock) / 1000 - duckLap - 8.3));
});

test('cat and dog keep moving after release at either frame rate', () => {
  for (const [i, pet] of animals.slice(0, 2).entries()) {
    const distances = [30, 60].map(fps => {
      const move = createPetMovement(pet, i), owner = walkLoop(pet.island)[4];
      const point = new Vector3(), last = new Vector3();
      let distance = 0;
      for (let step = 1; step <= fps * 17; step++) {
        last.copy(point);
        move(step / fps, step <= fps * 12 ? owner : null, false, point);
        if (step > fps * 12) distance += point.distanceTo(last);
      }
      return distance;
    });
    assert.ok(distances[0] > 2 && Math.abs(distances[0] - distances[1]) < .05);
  }
});

test('a cat released on a bridge can retrace its approach without freezing', () => {
  const move = createPetMovement(animals[0], 0);
  const owner = walkLoop('justice')[4], point = new Vector3(), atRelease = new Vector3();
  for (let frame = 1; frame <= 540; frame++) {
    move(frame / 30, frame <= 480 ? owner : null, false, point);
    if (frame === 480) atRelease.copy(point);
  }
  assert.ok(point.distanceTo(atRelease) > .5);
});
