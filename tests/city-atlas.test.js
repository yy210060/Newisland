import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { islands, dailyIslands, dailyLinks, links, ranges, okinawa, village, inset } from '../src/islands.js';
import { promoIsland } from '../src/promo-screen.js';
import { passageAt, seaLanes } from '../src/offshore.js';
import { marinePassageAt, makeMarineScenery, windFarm } from '../src/marine-scenery.js';
import { setNightLights } from '../src/night-lighting.js';
import { blockedOutdoorConnections, footPath, islandFootways } from '../src/routes.js';
import { shore } from '../src/terrain.js';
import { railPoint } from '../src/rail-geometry.js';
import { bridgeSurface, bridgeSurfaceKey } from '../src/bridge-surfaces.js';
import { skyState } from '../src/sky-clock.js';
import { createWeather } from '../src/weather-effects.js';
import { representatives } from '../src/citizens.js';
import { figurePhoto } from '../src/figure-photos.js';
import { statSync } from 'node:fs';

test('clouds face the same direction they drift after each wind change', () => {
  const weather = createWeather();
  for (const windDirection of [82, 257]) {
    weather.configure({ windDirection, wind: 8, cloud: 100 });
    const clouds = weather.group.children.filter(part => part.isGroup && part.visible);
    weather.update(0);
    const previous = clouds.map(cloud => cloud.position.clone());
    weather.update(1);
    for (const [i, cloud] of clouds.entries()) {
      assert.equal(cloud.rotation.y, clouds[0].rotation.y);
      const motion = cloud.position.clone().sub(previous[i]).normalize();
      const facing = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), cloud.rotation.y);
      assert.ok(motion.dot(facing) > .999);
    }
  }
});

test('all outdoor networks stay connected around reserved building footprints', () => {
  assert.deepEqual(blockedOutdoorConnections, []);
  for (const island of [...islands, ...dailyIslands, inset]) assert.ok(islandFootways(island.id).length >= 16);
  assert.ok(footPath('villa', 'airport').length > 0);
  assert.ok(footPath('campus', 'duck-campus-pier').length > 0);
});

test('each of the 28 connecting bridges has its own deck and rail material', () => {
  const edges = [...links, ...dailyLinks];
  assert.equal(new Set(edges.map(([from, to]) => bridgeSurfaceKey(from, to))).size, 28);
  const decks = edges.map(([from, to]) => bridgeSurface(from, to).deck);
  assert.equal(new Set(decks).size, 28);
  assert.equal(new Set(decks.map(mat => Buffer.from(mat.map.image.data).toString('base64'))).size, 28);
});

test('offshore vessels use clear lanes and both models appear in each pair of passages', () => {
  const grounds = [...islands, ...dailyIslands, ...ranges, okinawa, village, inset, promoIsland];
  for (const lane of seaLanes) for (const ground of grounds) {
    for (let i = 0; i < 180; i++) {
      const a = i / 180 * Math.PI * 2, r = shore(a, ground.radius, ground.seed) * 1.08;
      const point = [ground.x + Math.cos(a) * r, ground.z + Math.sin(a) * r * ground.along];
      const distance = Math.hypot(Math.max(0, lane.start - point[0], point[0] - lane.end), lane.z - point[1]);
      assert.ok(distance > 4, `offshore lane near ${ground.id ?? 'mountain'}`);
    }
    for (let i = 0; i < 200; i++) {
      const point = railPoint(i / 200, new THREE.Vector3());
      assert.ok(Math.abs(point.z - lane.z) > 4);
    }
  }
  for (const seed of [1, 42, 317, 61231, 0x8e7f3c]) {
    assert.equal(passageAt(0, seed), null);
    const first = passageAt(38, seed), second = passageAt(120, seed);
    assert.deepEqual(new Set([first.kind, second.kind]), new Set(['cargo', 'cruise']));
    assert.notEqual(first.x, passageAt(40, seed).x);
  }
});

test('whales and dolphins use different clear offshore reaches and respect reduced motion', () => {
  const grounds = [...islands, ...dailyIslands, ...ranges, okinawa, village, inset, promoIsland];
  const rail = Array.from({ length: 168 }, (_, i) => railPoint(i / 168));
  function clear(x, z, shoreMargin) {
    for (const ground of grounds) {
      const dx = x - ground.x, dz = (z - ground.z) / ground.along;
      const radius = shore(Math.atan2(dz, dx), ground.radius, ground.seed);
      assert.ok(Math.hypot(dx, dz) - radius > shoreMargin);
    }
    assert.ok(seaLanes.every(lane => Math.abs(lane.z - z) > 12));
    assert.ok(rail.every(point => Math.hypot(point.x - x, point.z - z) > 8));
  }
  for (const [x, z] of windFarm) clear(x, z, 10);
  for (const seed of [1, 42, 98, 1024]) {
    const reaches = { whale: new Set(), dolphin: new Set() };
    for (let time = 0; time < 260; time += .5) {
      const event = marinePassageAt(time, seed);
      if (!event) continue;
      reaches[event.kind].add(event.reach);
      clear(event.x, event.z, 8);
      assert.ok(windFarm.every(([x, z]) => Math.hypot(x - event.x, z - event.z) > 8));
    }
    assert.equal(reaches.whale.size, 4);
    assert.equal(reaches.dolphin.size, 4);
  }
  const marine = makeMarineScenery(98);
  const whale = marine.group.getObjectByName('surfacing-whale');
  marine.update(45, false);
  assert.equal(whale.visible, true);
  marine.update(45, true);
  assert.equal(whale.visible, false);
  let lamp;
  marine.group.getObjectByName('offshore-turbine-1').traverse(part => {
    if (part.userData.nightLight) lamp = part;
  });
  assert.equal(lamp.visible, false);
  setNightLights(marine.group, true);
  assert.equal(lamp.visible, true);
});

test('Taipei date controls sunlight, twilight and night independently of fixed spectator animation', () => {
  const weather = { sunrise: '2026-11-25T06:12', sunset: '2026-11-25T17:08', isDay: true };
  assert.equal(skyState(Date.parse('2026-11-25T04:00:00Z'), weather).night, false);
  const dusk = skyState(Date.parse('2026-11-25T09:22:00Z'), weather);
  assert.equal(dusk.night, true);
  assert.ok(dusk.twilight > .60);
  assert.equal(skyState(Date.parse('2026-11-25T16:00:00Z')).night, true);
  assert.equal(skyState(Date.parse('2026-11-25T04:00:00Z'), weather, true).night, true);
});

test('every representative photo resolves to a unique bundled asset with attribution', () => {
  const photos = representatives.filter(person => !person.staticExhibit).map(person => figurePhoto(person.id));
  for (const photo of photos) {
    assert.match(photo.source, /^https:\/\//);
    assert.ok(photo.credit && photo.license);
    assert.ok(statSync(new URL('../public' + photo.src, import.meta.url)).size > 0);
  }
  assert.equal(new Set(photos.map(photo => photo.src)).size, 26);
});
