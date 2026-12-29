import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { airportIslandId, dailyIslands, dailyLinks, districtLinks, groundById, inset, islands, links, mainMapIslands, okinawa, ranges, village } from '../src/islands.js';
import { airportRunway, flightPosition } from '../src/flight.js';
import { okinawaRunway } from '../src/okinawa.js';
import { bridgePath, liftLinks, makeBridges } from '../src/bridges.js';
import { clearCameraDepth, legacyMapSize, mapOffset, mapTarget, overviewFrame, overviewHalfSize } from '../src/map-view.js';
import { places } from '../src/places.js';
import { railPoint, tunnel } from '../src/rail-geometry.js';
import { footPath, islandFootways } from '../src/routes.js';
import { coastOutline, makeTerrain, shore } from '../src/terrain.js';
import { promoIsland } from '../src/promo-screen.js';

const rail = Array.from({ length: 1440 }, (_, i) => railPoint(i / 1440));
const planet = [...mainMapIslands, ...dailyIslands];

function coast(island, index) {
  const theta = index * Math.PI / 180;
  const radius = 1.01 * shore(theta, island.radius, island.seed);
  return new THREE.Vector3(island.x + Math.cos(theta) * radius, 0, island.z + Math.sin(theta) * radius * island.along);
}

function offshore(point, island) {
  const dx = point.x - island.x, dz = (point.z - island.z) / island.along;
  return Math.hypot(dx, dz) - 1.01 * shore(Math.atan2(dz, dx), island.radius, island.seed);
}

test('daily facilities occupy distinct district land reached from the campus', () => {
  assert.deepEqual(places.filter(item => item.island === 'soochow').map(item => item.id), ['campus']);
  assert.equal(districtLinks.length, 8);
  for (const place of places.filter(item => ![okinawa.id, village.id].includes(item.island) && !['plaza', 'campus'].includes(item.id))) {
    assert.ok(dailyIslands.some(island => island.id === place.island), place.name);
    assert.ok(footPath('campus', place.id).length > 1, place.name);
  }
  for (const [, id] of districtLinks) {
    const own = groundById.get(id);
    for (const other of [...planet, ...ranges].filter(island => island !== own)) {
      for (let index = 0; index < 360; index += 5) assert.ok(offshore(coast(own, index), other) > 2, id);
    }
  }
  const airport = groundById.get(airportIslandId), migration = groundById.get('migration');
  const right = new THREE.Vector3(mapOffset.z, 0, -mapOffset.x).normalize();
  assert.ok(new THREE.Vector3(airport.x - migration.x, 0, airport.z - migration.z).dot(right) < -25);
});

test('raised bridges connect grounded lifts across a clear railway corridor', () => {
  const bridges = makeBridges();
  for (const [inner, outer] of liftLinks) {
    const [entry, up, across, exit] = bridgePath(inner, outer);
    assert.equal(entry.x, up.x);
    assert.equal(entry.z, up.z);
    assert.equal(across.x, exit.x);
    assert.equal(across.z, exit.z);
    assert.ok(up.y > entry.y && across.y > exit.y && up.y === across.y);
    assert.ok(up.y - .32 > 3.7); // Deck underside clears the station canopies.
    const crossesRail = [];
    for (let i = 0; i <= 300; i++) {
      const p = up.clone().lerp(across, i / 300);
      const turn = rail.findIndex(q => Math.hypot(q.x - p.x, q.z - p.z) < .40) / rail.length;
      if (turn >= 0) crossesRail.push(turn);
    }
    assert.ok(crossesRail.length > 0, outer);
    assert.ok(crossesRail.every(turn => turn + .01 < tunnel.start || turn - .01 > tunnel.end), outer);
  }
  assert.equal(bridges.group.children.filter(part => part.geometry?.type === 'BoxGeometry' && part.material.transparent).length, 28);
  assert.equal(new Set(bridges.group.children.filter(part => part.isGroup && part.userData.bridge).map(part => part.userData.bridge)).size, 10);
});

test('every bridge approach and bend has one continuous walking surface', () => {
  const { group } = makeBridges();
  const land = new Map([...groundById].map(([id, island]) => {
    const terrain = makeTerrain(island);
    terrain.updateMatrixWorld(true);
    return [id, terrain.children[0]];
  }));
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  for (const [from, to] of [...links, ...dailyLinks]) {
    const deck = group.getObjectByName('bridge-deck:' + from + ':' + to);
    const path = bridgePath(from, to);
    if (districtLinks.some(([, destination]) => destination === to)) continue;
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i], lateral = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
      const count = Math.max(13, Math.ceil(a.distanceTo(b) * 8));
      for (let j = 0; j < count; j++) for (const offset of [-.43, 0, .43]) {
        const point = a.clone().lerp(b, (j + .37) / count).addScaledVector(lateral, offset);
        ray.set(point.clone().setY(10), down);
        const ground = ray.intersectObjects([land.get(from), land.get(to)]).find(hit => hit.face.materialIndex === 1);
        const top = ray.intersectObject(deck).filter(hit => hit.face.normal.y > .5);
        assert.equal(top.length + Number(Boolean(ground)), 1, [from, to, i, j, offset].join(' '));
      }
    }
  }
});

test('bridge lifts have a separate ground landing and meet the deck at the upper stop', () => {
  const bridges = makeBridges();
  const platforms = bridges.group.children.filter(mesh => mesh.name === 'bridge-lift-platform');
  const landings = bridges.group.children.filter(mesh => mesh.name === 'bridge-lift-landing');
  const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  assert.equal(platforms.length, 14);
  assert.equal(landings.length, platforms.length);
  assert.ok(platforms.every(mesh => !mesh.visible));
  for (const [index, [from, to]] of liftLinks.entries()) {
    const [baseA, up, across, baseB] = bridgePath(from, to);
    const pair = platforms.slice(index * 2, index * 2 + 2);
    bridges.syncLifts([baseA, baseB]);
    assert.ok(pair.every(mesh => !mesh.visible));
    const halfway = baseA.clone().lerp(up, .5);
    bridges.syncLifts([halfway]);
    assert.ok(pair[0].visible && !pair[1].visible);
    assert.ok(Math.abs(pair[0].position.y + pair[0].scale.y / 2 - halfway.y) < 1e-6);
    bridges.syncLifts([up, across]);
    const dir = across.clone().sub(up).normalize();
    const lateral = new THREE.Vector3(dir.z, 0, -dir.x);
    const deck = bridges.group.getObjectByName('bridge-deck:' + from + ':' + to);
    const vertices = deck.geometry.getAttribute('position');
    const distances = Array.from({ length: vertices.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(vertices, i).sub(up).dot(dir));
    assert.ok(pair.every(mesh => mesh.visible && Math.abs(mesh.position.y + mesh.scale.y / 2 - up.y) < 1e-6));
    assert.ok(Math.abs(Math.min(...distances) - pair[0].scale.z / 2) < 1e-5);
    assert.ok(Math.abs(up.distanceTo(across) - Math.max(...distances) - pair[1].scale.z / 2) < 1e-5);
    for (const [i, [id, base]] of [[from, baseA], [to, baseB]].entries()) {
      const terrain = makeTerrain(groundById.get(id));
      terrain.updateMatrixWorld(true);
      const apron = landings[index * 2 + i];
      for (const along of [-.67, -.19, .33, .68]) for (const offset of [-.94, -.37, .13, .92]) {
        ray.set(base.clone().addScaledVector(dir, along).addScaledVector(lateral, offset).setY(10), down);
        const ground = ray.intersectObject(terrain.children[0]).find(hit => hit.face.materialIndex === 1);
        const landing = ray.intersectObject(apron).find(hit => hit.face.normal.y > .5);
        assert.notEqual(Boolean(ground), Boolean(landing), id);
        assert.ok(Math.abs((ground ?? landing).point.y - base.y) < .026, id);
      }
      terrain.children[0].geometry.dispose();
    }
  }
  bridges.syncLifts([]);
  assert.ok(platforms.every(mesh => !mesh.visible));
});

test('the village bridge has three low spans and connects every village destination to the existing overseas landing', () => {
  const deck = bridgePath(okinawa.id, village.id);
  assert.equal(deck.length, 4);
  assert.ok(deck.slice(1).every((point, i) => Math.abs(point.y - deck[i].y) < .1));
  for (const place of places.filter(place => place.island === village.id)) {
    assert.ok(footPath('naha-airport', place.id).length > 1, place.id);
  }
});

test('the 100 percent overview frames every visitable island at desktop and portrait sizes', () => {
  for (const aspect of [1.52, .70]) {
    const half = overviewHalfSize(aspect);
    assert.ok(half > legacyMapSize(aspect));
    const camera = new THREE.OrthographicCamera(-half * aspect, half * aspect, half, -half, .1, 950);
    camera.position.copy(mapTarget).add(mapOffset);
    camera.lookAt(mapTarget);
    camera.updateMatrixWorld();
    for (const island of aspect > 1 ? [...planet, ...ranges] : planet) {
      for (let index = 0; index < 360; index += 5) {
        const position = coast(island, index).project(camera);
        assert.ok(Math.abs(position.x) < 1 && Math.abs(position.y) < 1, island.id);
      }
    }
  }
});

test('the distant camera keeps outlying islands inside measured HUD bounds at every heading', () => {
  const coast = [...planet, ...ranges, okinawa].flatMap(coastOutline);
  const world = new THREE.Box3().setFromPoints(coast);
  for (const [width, height, top, bottom] of [[314, 430, 105, 52], [384, 639, 139, 55], [550, 358, 111, 47]]) {
    for (let angle = 0; angle < 360; angle += 10) {
      const backward = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(58),
        THREE.MathUtils.degToRad(angle));
      const fit = overviewFrame(coast, backward, { width, height, top, bottom });
      const halfWidth = fit.half * width / height;
      const camera = new THREE.OrthographicCamera(fit.centerX - halfWidth, fit.centerX + halfWidth,
        fit.centerY + fit.half, fit.centerY - fit.half, .1, 950);
      camera.position.copy(mapTarget).addScaledVector(backward, mapOffset.length());
      camera.lookAt(mapTarget);
      camera.far = clearCameraDepth(camera, mapTarget, backward, world, -.5);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      for (const point of coast) {
        const p = point.clone().project(camera);
        const y = (1 - p.y) * height / 2;
        assert.ok(Math.abs(p.x) < 1 && y >= top - .01 && y <= height - bottom + .01);
        assert.ok(p.z > -1 && p.z < 1);
      }
    }
  }
});

test('the Okinawa aircraft completes both rollouts and clears railway and terrain', () => {
  const airport = groundById.get(airportIslandId);
  const terrain = [...planet, ...ranges, okinawa].map(makeTerrain);
  terrain.forEach(object => object.updateMatrixWorld(true));
  const position = new THREE.Vector3(), direction = new THREE.Vector3(), ray = new THREE.Raycaster();
  assert.equal(flightPosition(0, false, position, direction), false);
  assert.equal(position.z, airport.z + airportRunway.z);
  assert.equal(flightPosition(1, false, position, direction), false);
  assert.equal(position.z, okinawa.z + okinawaRunway.z);
  let flights = 0;
  for (let step = 0; step <= 540; step++) {
    if (!flightPosition(step / 540, false, position, direction)) continue;
    flights++;
    ray.set(new THREE.Vector3(position.x, 40, position.z), new THREE.Vector3(0, -1, 0));
    const ground = ray.intersectObjects(terrain, true)[0]?.point.y;
    const aboveRunway = [airport, okinawa].some((island, i) => {
      const strip = [airportRunway, okinawaRunway][i];
      return Math.abs(position.z - island.z - strip.z) <= strip.width / 2 && Math.abs(position.x - island.x - strip.x) <= strip.length / 2;
    });
    if (ground !== undefined) assert.ok(position.y - ground > (aboveRunway ? .23 : .35));
    if (rail.some(p => Math.hypot(p.x - position.x, p.z - position.z) < 2.5)) assert.ok(position.y > 6);
  }
  assert.ok(flights > 200);
});

test('day and night toggle the building, interior and transport lights together', async () => {
  const { makeInterior, makeLandmarks } = await import('../src/models.js');
  const { setNightLights } = await import('../src/night-lighting.js');
  const { createTransit } = await import('../src/transport.js');
  const root = new THREE.Group();
  const landmarks = makeLandmarks();
  const airport = places.find(item => item.id === 'airport');
  const interior = makeInterior(airport, groundById.get(airport.island), 0);
  root.add(landmarks, makeBridges().group, createTransit().group, interior);
  const lights = [];
  root.traverse(object => { if (object.userData.nightLight) lights.push(object); });
  const exteriorFor = id => lights.some(object => object.parent.userData.exterior === id);
  for (const id of ['campus', 'hospital', 'school', 'villa', 'villa-east', 'airport', 'market', 'tower', 'fire', 'police']) assert.ok(exteriorFor(id), id);
  assert.ok(lights.some(light => light.isPointLight && light.parent === interior));
  assert.ok(lights.every(light => !light.visible));
  setNightLights(root, true);
  assert.ok(lights.every(light => light.visible));
  setNightLights(root, false);
  assert.ok(lights.every(light => !light.visible));
});

test('the expanded Ideas Plaza sits to the lower left of the airport terminal in the overview', () => {
  const airport = groundById.get(airportIslandId);
  const terminal = places.find(place => place.id === 'airport');
  const right = new THREE.Vector3(mapOffset.z, 0, -mapOffset.x).normalize();
  const up = mapOffset.clone().cross(right).normalize();
  const delta = new THREE.Vector3(inset.x - airport.x - terminal.local[0], 0, inset.z - airport.z - terminal.local[1]);
  assert.ok(mainMapIslands.includes(inset));
  assert.ok(delta.dot(right) < -10 && delta.dot(up) < -10);
  assert.ok(inset.radius ** 2 * inset.along > 2 * 8.2 ** 2 * .72);
  assert.ok(rail.every(point => offshore(point, inset) > 2));
  assert.ok(planet.filter(island => island !== inset).every(island =>
    coastOutline(inset).every(point => offshore(point, island) > 2)));
});

test('the supplied beach scenery leaves the footways clear', async () => {
  const file = await readFile(new URL('../public/art/atlas-human-rights-beach.glb', import.meta.url));
  const data = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data, '');
  const island = groundById.get('beach-island');
  const origin = new THREE.Vector3(island.x, -.88, island.z);
  const ray = new THREE.Raycaster(undefined, new THREE.Vector3(0, -1, 0), 0, .89);
  scene.updateMatrixWorld(true);
  for (const [start, end] of islandFootways(island.id)) {
    const side = new THREE.Vector3(end.z - start.z, 0, start.x - end.x).normalize();
    for (let step = 0; step <= 20; step++) for (const offset of [-.16, 0, .16]) {
      ray.ray.origin.copy(start).lerp(end, step / 20).addScaledVector(side, offset).sub(origin);
      assert.equal(ray.intersectObject(scene).length, 0, 'beach furnishings should clear the pedestrian path');
    }
  }
});

test('the yellow duck runs a water route between independent walking piers', async () => {
  const { duckPosition, duckStops } = await import('../src/plaza-ferry.js');
  const { duckTrip, duckLap } = await import('../src/duck-schedule.js');
  const point = new THREE.Vector3(), heading = new THREE.Vector3();
  assert.equal(duckPosition(0, point, heading), 'campus');
  assert.deepEqual([point.x, point.z], duckStops.campus.board);
  assert.equal(duckPosition(duckLap / 2, point, heading), 'plaza');
  assert.ok(Math.hypot(point.x - duckStops.plaza.board[0], point.z - duckStops.plaza.board[1]) < .0001);
  const bridge = bridgePath('migration', 'gender');
  const crossing = new THREE.Vector3();
  let railCrossed = false, bridgeCrossed = false;
  for (let i = 0; i <= duckLap; i += .1) {
    duckPosition(i, point, heading);
    assert.ok([...planet, promoIsland].every(island => offshore(point, island) > 1.4), 'boat clears land and the billboard island');
    for (const railPoint of rail) {
      if (Math.hypot(point.x - railPoint.x, point.z - railPoint.z) > 1.2) continue;
      railCrossed = true;
      assert.ok(railPoint.y - .84 > 2.08, 'boat fits under the rail deck');
    }
    for (let segment = 1; segment < bridge.length; segment++) {
      const a = bridge[segment - 1], b = bridge[segment];
      const dx = b.x - a.x, dz = b.z - a.z;
      const fraction = THREE.MathUtils.clamp(((point.x - a.x) * dx + (point.z - a.z) * dz) / (dx ** 2 + dz ** 2), 0, 1);
      crossing.copy(a).lerp(b, fraction);
      if (Math.hypot(point.x - crossing.x, point.z - crossing.z) > 1.2) continue;
      bridgeCrossed = true;
      assert.ok(crossing.y - .32 > 2.08, 'boat fits under the footbridge');
    }
  }
  assert.ok(railCrossed && bridgeCrossed);
  assert.ok(footPath('campus', 'duck-campus-pier').length > 1);
  assert.ok(footPath('plaza', 'duck-plaza-pier').length > 1);
  assert.equal(footPath('duck-campus-pier', 'duck-plaza-pier').length, 0);
  let boarded = 0;
  for (let dock = 0; dock < 960_000; dock += duckLap * 1000) {
    const trips = Array.from({ length: 30 }, (_, index) => duckTrip(index, 0, dock, 30)).filter(trip => trip?.dock === dock);
    assert.ok(trips.length <= 4);
    assert.equal(new Set(trips.map(trip => trip.seat)).size, trips.length);
    boarded += trips.length;
  }
  assert.ok(boarded > 1);
});
