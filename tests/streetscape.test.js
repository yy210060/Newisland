import { buildingAccess, placesById } from '../src/places.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { beachEntry, beachHeight, waterEntry } from '../src/beach.js';
import { animals, representatives } from '../src/citizens.js';
import { driftLapSeconds, makeDriftCar } from '../src/drift-car.js';
import { groundById } from '../src/islands.js';
import { seaLevel } from '../src/ocean.js';
import { petAppearance } from '../src/pet-appearance.js';
import { okinawaPlaces } from '../src/okinawa-places.js';
import { driftRoadPose, groundHeight, roadPosition, shopStop, shuttleRoadPoint, vehicleRoadPoint } from '../src/okinawa.js';
import { footPath, islandFootways, walkLoop, walkPosition } from '../src/routes.js';
import { buildStreetEdges } from '../src/street-edges.js';
import { campusEntrance } from '../src/entrances.js';
import { overlapsCorridor, streetLayout } from '../src/street-layout.js';
import { addShallows, elevation, makeTerrain } from '../src/terrain.js';
import { advanceGait, petScale, petStride, quadrupedStep, standingScale, walkingRate } from '../src/walking-animation.js';
import { bodyStep, humanLeg, humanStep } from '../src/human-gait.js';
import { createWalkers } from '../src/walkers.js';

test('pavement triangles stay within grid cells and bridge-side footways share a continuous walking surface', () => {
  const probe = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0);
  const sample = new THREE.Vector3();
  for (const island of groundById.values()) {
    const terrain = makeTerrain(island);
    terrain.updateMatrixWorld(true);
    const mesh = terrain.children[0];
    const { groups, index, attributes: { position } } = mesh.geometry;
    const top = groups[1];
    for (let i = top.start; i < top.start + top.count; i += 3) {
      const triangle = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      for (const coord of [triangle.map(n => position.getX(n)), triangle.map(n => position.getZ(n))]) {
        assert.ok(Math.max(...coord) - Math.min(...coord) <= 1.00002, island.id);
      }
    }
    for (const [a, b] of islandFootways(island.id)) for (let step = 0; step <= 8; step++) {
      sample.copy(a).lerp(b, step / 8);
      probe.set(sample.clone().setY(15), down);
      const hit = probe.intersectObject(mesh, false)[0];
      const height = elevation(sample.x - island.x, sample.z - island.z, island);
      assert.ok(hit && Math.abs(hit.point.y - height) < .025, island.id);
    }
    if (island.biome === 'beach') for (let z = beachEntry; z <= waterEntry; z += .1) {
      probe.set(new THREE.Vector3(island.x, 10, island.z + z), down);
      assert.ok(Math.abs(probe.intersectObject(mesh, false)[0].point.y - beachHeight(z)) < .04);
    }
    mesh.geometry.dispose();
  }
  assert.ok(footPath('campus', 'hospital').length > 1);
});

test('the relocated shuttle road stays outside landmark walls and meets the shop at pavement level', () => {
  const point = new THREE.Vector3();
  for (let n = 0; n <= 180; n++) {
    roadPosition(n / 180, point);
    for (const { id, local: [x, z], size: [width, depth] } of okinawaPlaces) {
      const dx = Math.max(0, Math.abs(point.x - x) - width / 2);
      const dz = Math.max(0, Math.abs(point.z - z) - depth / 2);
      assert.ok(Math.hypot(dx, dz) > 1.08, id);
    }
  }
  const island = groundById.get('okinawa');
  const stop = roadPosition(shopStop);
  assert.ok(Math.abs(stop.x - 6.93) < .1);
  vehicleRoadPoint(shopStop, point);
  assert.ok(Math.abs(point.y + .035 - groundHeight(point.x - island.x, point.z - island.z)) < .035);
});

test('pedestrian joins are level, and the shared campus approach follows the ramp', () => {
  for (const island of groundById.values()) {
    const { vehicle } = streetLayout(island);
    if (vehicle || island.id === 'disability') continue;
    assert.equal(buildStreetEdges(island, makeTerrain(island)), undefined, island.id);
  }
  const island = groundById.get('soochow');
  const {width}=campusEntrance;
  const route=footPath('campus','hospital',true,true);
  const {door}=buildingAccess(placesById.get('campus'));
  assert.deepEqual(route[0].toArray(),[island.x+door[0],door[1],island.z+door[2]]);
  assert.ok(route[0].y>2);
  for(let i=1;i<9;i++){
    const d=route[i].clone().sub(route[i-1]);
    assert.ok(Math.abs(d.y)<=Math.hypot(d.x,d.z)/12+.0001);
  }
  assert.ok(streetLayout(island).walks.some(walk => walk.width === width));
  assert.ok(footPath('campus', 'justice-portico').length > 3);
  assert.equal(footPath('duck-plaza-pier', 'plaza').length, 3);
});

test('every raised curb face stays out of full-width walking and vehicle corridors', () => {
  const crossing = { line: [[-2, 0], [2, 0]], width: 1.26 };
  assert.ok(overlapsCorridor([[0, -2], [.5, 2], [1, 2]], crossing), 'vertices alone miss the crossing');
  assert.ok(overlapsCorridor([[-4, -4], [4, -4], [0, 8]], crossing), 'a large platform contains the route');
  assert.equal(overlapsCorridor([[-1, .8], [1, .8], [1, 2]], crossing), false);
  for (const id of ['okinawa', 'civic-services-island']) {
    const island = groundById.get(id);
    const { geometry } = buildStreetEdges(island, makeTerrain(island));
    const { index } = geometry, positions = geometry.getAttribute('position');
    const { protectedRoutes } = streetLayout(island);
    for (let i = 0; i < index.count; i += 3) {
      const vertices = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const polygon = vertices.map(vertex => [positions.getX(vertex), positions.getZ(vertex)]);
      assert.ok(protectedRoutes.every(corridor => !overlapsCorridor(polygon, corridor)), id);
    }
  }
});

test('nearshore profiles deepen continuously on the water plane around different coasts', () => {
  const material = new THREE.MeshBasicMaterial();
  for (const id of ['beach-island', 'harbor-island', 'okinawa']) {
    const land = groundById.get(id), terrain = makeTerrain(land);
    addShallows(terrain, land, material, seaLevel);
    const geometry = terrain.getObjectByName('coastal-shallows').geometry;
    const uv = geometry.getAttribute('uv'), positions = geometry.getAttribute('position');
    const spokes = uv.count / 4;
    for (let i = 0; i < uv.count; i++) {
      assert.ok(Math.abs(positions.getY(i) - seaLevel) < .019, id);
      if (i >= spokes) {
        assert.ok(uv.getX(i) > uv.getX(i - spokes), id);
        assert.ok(uv.getY(i) > uv.getY(i - spokes), id);
      }
    }
  }
});

test('strolling residents keep their exact picking target at the enlarged head', () => {
  const walker = createWalkers({});
  const resident = representatives[0], seconds = 10;
  walker.update(seconds);
  const point = walker.lookup(resident.id);
  const expected = walkPosition(walkLoop(resident.island), seconds * walkingRate / 29);
  assert.ok(point.distanceTo(expected) < 1e-7);
  const { point: head } = walker.targets[0];
  assert.ok(Math.abs(head.y - point.y - .87 * standingScale) < 1e-7);
  assert.equal(walker.pick(0, 'people'), resident);
  assert.equal(walker.pick(1, 'limbs'), resident);
  assert.equal(walker.pick(3, 'animal-limbs').id, 'pet-1');
});

test('the scenic AE86 completes two laps inside the paved road and yields its drift to the shuttle', () => {
  const model = makeDriftCar(), car = new THREE.Vector3(), shuttle = new THREE.Vector3();
  const island = groundById.get('okinawa');
  const centerline = Array.from({ length: 800 }, (_, i) => roadPosition(i / 799));
  model.update(0, shuttle, false);
  const start = model.group.position.clone();
  let previous = start.clone(), turns = 0;
  for (let seconds = .2; seconds < driftLapSeconds * 2; seconds += .2) {
    const t = seconds / driftLapSeconds + .35;
    const { heading, slip } = driftRoadPose(t, car);
    assert.ok(car.distanceTo(previous) < .7 && car.distanceTo(previous) > .12);
    previous.copy(car);
    shuttleRoadPoint(t, shuttle);
    if (Math.abs(slip) > .12) {
      assert.ok(Math.abs(driftRoadPose(t, car, shuttle).slip) < Math.abs(slip) * .55);
      turns++;
    }
    const yaw = heading + slip;
    for (const x of [-.348, .348]) for (const z of [-.72, .72]) {
      const px = car.x - island.x + x * Math.cos(yaw) + z * Math.sin(yaw);
      const pz = car.z - island.z - x * Math.sin(yaw) + z * Math.cos(yaw);
      assert.ok(centerline.some(point => Math.hypot(point.x - px, point.z - pz) < 1.09), `drift crossed road edge at ${t}`);
    }
  }
  assert.ok(turns > 10);
  model.update(driftLapSeconds * 2, shuttle, false);
  assert.ok(model.group.position.distanceTo(start) < 1e-6);
});

test('both species keep the picking target aligned to the larger head', () => {
  const walkers = createWalkers({});
  for (const animal of animals.slice(0, 2)) {
    const point = walkers.lookup(animal.id);
    const target = walkers.targets.find(({ person }) => person === animal).point;
    const height = (animal.kind === 'cat' ? .33 : .36) * petScale[animal.kind];
    assert.ok(Math.abs(target.y - point.y - height) < .001);
    assert.ok(target.distanceTo(point) > .51);
  }
});

test('quadruped strides follow distance, alternate support, and settle when stopped', () => {
  const gait = { phase: 0, angle: 0, motion: 0 };
  const point = new THREE.Vector3(), next = new THREE.Vector3(0, 0, .14);
  advanceGait(gait, point, next, .56);
  assert.ok(Math.abs(gait.phase - Math.PI / 2) < 1e-7);
  for (const [kind, stride] of Object.entries(petStride)) {
    const peaks = Array.from({ length: 4 }, (_, leg) => {
      const lifts = Array.from({ length: 100 }, (_, i) => quadrupedStep(i / 100 * 2 * Math.PI, leg, kind).lift);
      return lifts.indexOf(Math.max(...lifts));
    });
    assert.equal(new Set(peaks).size, 4);
    const positions = [.18, .35, .58].map(progress => {
      const foot = quadrupedStep(progress * 2 * Math.PI, 0, kind);
      assert.equal(foot.lift, 0);
      return stride * progress + foot.swing;
    });
    assert.ok(Math.max(...positions) - Math.min(...positions) < 1e-9);
  }
  for (let frame = 0; frame < 30; frame++) advanceGait(gait, next, next, .56);
  assert.ok(gait.motion < .0001);
});

test('people alternate planted feet and swing the opposite arm, with forward knee articulation', () => {
  const steps = [-1, 1].map(side => humanStep(.4, side, 1, .55));
  assert.ok(steps[0].reach > steps[1].reach);
  assert.ok(steps[0].swing < 0 && steps[1].swing > 0);
  assert.ok(steps.every(step => step.stance && step.lift === 0));
  const p = 2 * Math.PI * .81;
  const foot = humanStep(p, -1, 1, .55);
  const body = bodyStep(p, 1);
  const knee = humanLeg(foot.reach, foot.lift, body.rise);
  assert.ok(!foot.stance && foot.lift > .08 && knee.kneeY > .08 && knee.kneeZ > foot.reach);
});

test('each cat has its own browser-ready skinned coat and the dogs share a playable rig', async () => {
  const cats = animals.filter(pet => pet.kind === 'cat').map(pet => petAppearance(pet).model);
  const dogs = animals.filter(pet => pet.kind === 'dog').map(pet => petAppearance(pet).model);
  assert.equal(new Set(cats).size, 6);
  assert.deepEqual([...new Set(dogs)], ['dog-natural']);
  for (const model of [...cats, dogs[0]]) {
    const glb = await readFile(new URL('../public/art/' + model + '.glb', import.meta.url));
    const manifest = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)));
    assert.ok(glb.byteLength < 110_000, model);
    for (const name of ['body', 'head', 'paw_0', 'paw_3', 'tail_2', 'blink_l', 'blink_r']) {
      assert.ok(manifest.skins[0].joints.some(index => manifest.nodes[index].name === name), model + ' ' + name);
    }
    assert.ok(manifest.meshes.every(mesh => mesh.primitives.every(part => part.attributes.COLOR_0 !== undefined)));
  }
});
