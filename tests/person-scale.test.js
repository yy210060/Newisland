import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Frustum, Group, Matrix4, OrthographicCamera, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { residents } from '../src/citizens.js';
import { residentPhase, cycle } from '../src/life-data.js';
import { createUmbrellas } from '../src/rain-gear.js';
import { dailyPosition, seatOf } from '../src/daily-activity.js';
import { residentScale } from '../src/walkers.js';
import { standingScale } from '../src/walking-animation.js';
import { makeCozyPeople } from '../src/cozy-people.js';
import { residentAppearance } from '../src/resident-appearance.js';

test('body scale is continuous across daily activities, ferry trips and flights', () => {
  const epoch = Date.UTC(2026, 11, 1);
  const phases = new Set();
  for (const [index, person] of residents.entries()) {
    for (let now = epoch + cycle; now < epoch + 5 * cycle;) {
      const state = residentPhase(person, index, epoch, now, epoch);
      phases.add(state.phase);
      const next = residentPhase(person, index, epoch, state.endsAt, epoch);
      assert.ok(state.endsAt > now);
      assert.ok(Math.abs(residentScale(person, state, state.endsAt - 1) -
        residentScale(person, next, state.endsAt)) < .001, person.id + ' ' + state.phase + ' -> ' + next.phase);
      if (['work', 'shop', 'commute-shop', 'hobby'].includes(state.phase)) {
        assert.equal(residentScale(person, state, now), person.usesWheelchair ? 1 : standingScale);
      }
      now = state.endsAt;
    }
  }
  assert.ok(phases.has('duck-outing') && phases.has('okinawa'));
});

test('the bedroom never changes body scale, even at the sleep boundary', () => {
  const person = residents.find(p => !p.usesWheelchair);
  const state = { phase: 'commute-work', startsAt: 0 };
  const previous = residentScale(person, { phase: 'sleep' }, 0);
  for (let frame = 0; frame <= 90; frame++) {
    const scale = residentScale(person, state, frame * 1000 / 30);
    assert.equal(scale, previous);
  }
  assert.equal(previous, standingScale);
});

test('a followed resident retains the same rig and size through zoom and posture changes', async t => {
  const bytes = await readFile(new URL('../public/art/cozy-wardrobe.glb', import.meta.url));
  const template = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => template);
  globalThis.document = {};
  t.after(() => { delete globalThis.document; });
  const person = residents[0], group = new Group(), origin = new Vector3();
  const positions = new Map([[person.id, origin]]);
  let loaded;
  const ready = new Promise(resolve => { loaded = resolve; });
  const art = makeCozyPeople(group, [person], [residentAppearance(person)], loaded);
  art.show(positions);
  assert.equal(art.fallback(0), false);
  await ready;
  art.show(positions);
  const rig = group.children[0];
  const gait = { phase: 0, angle: 0, motion: 0, pedal: 0 };
  const pose = mode => art.pose(0, origin, gait, standingScale, '#bdbdbd', mode);
  pose('walk');
  const initial = rig.scale.y;
  const height = new Box3().setFromObject(rig, true).max.y;
  assert.ok(Math.abs(height - (.99 + .17 / 2) * standingScale) < .001);
  gait.phase = Math.PI / 2;
  gait.motion = 1;
  pose('walk');
  const yaw = name => rig.getObjectByName(name).rotation.y;
  const pelvis = yaw('hips');
  const shoulders = pelvis + yaw('spine') + yaw('chest');
  assert.ok(pelvis * shoulders < 0);
  assert.ok(Math.abs(shoulders + yaw('neck')) < Math.abs(shoulders));
  pose('seat');
  for (const name of ['hips', 'spine', 'chest', 'neck']) assert.ok(Math.abs(yaw(name)) < 1e-6);
  for (const mode of ['bike', 'seat', 'umbrella', 'walk']) {
    art.show(positions, undefined, person.id);
    pose(mode);
    assert.equal(group.children[0], rig);
    assert.equal(rig.scale.y, initial);
  }
  const umbrella = createUmbrellas(group);
  const wrist = new Vector3();
  for (let frame = 0; frame < 60; frame++) {
    gait.angle = gait.phase = frame * Math.PI / 30;
    pose('umbrella');
    umbrella(0, art.grip(0, wrist), gait.angle, standingScale);
    const handle = group.getObjectByName('umbrella-0');
    assert.ok(handle.position.distanceTo(rig.getObjectByName('handL').getWorldPosition(new Vector3())) < 1e-6);
    assert.ok(handle.position.y + .62 * standingScale > height);
    assert.equal(rig.scale.y, initial);
  }
  umbrella(0, null);
  const canopy = group.getObjectByName('umbrella-0');
  assert.equal(canopy.visible, false);
  group.remove(canopy);
  let previous = Infinity;
  for (let frame = 0; frame <= 30; frame++) {
    gait.sit = frame / 30;
    pose('seat');
    const hip = rig.getObjectByName('hips').getWorldPosition(new Vector3()).y;
    assert.ok(hip <= previous && (frame === 0 || previous - hip < .01));
    previous = hip;
  }
  assert.ok(Math.abs(new Box3().setFromObject(rig, true).min.y) < .01);
  const camera = new OrthographicCamera(-50, 50, 50, -50, .1, 200);
  const view = (x, zoom) => {
    camera.position.set(x, 0, 90);
    camera.zoom = zoom;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(
      camera.projectionMatrix, camera.matrixWorldInverse));
  };
  for (const zoom of [1, 2.2, 2.4, 3, 8, 26, 1]) {
    art.show(positions, view(0, zoom));
    assert.ok(art.active(0));
    assert.equal(group.children[0], rig);
  }
  art.show(positions, view(35, 8));
  assert.equal(art.active(0), false);
  assert.equal(rig.visible, false);
  assert.equal(art.fallback(0), false);
  art.show(positions, view(0, 8));
  pose('walk');
  assert.equal(rig.visible, true);
  assert.equal(group.children[0], rig);

  const crowd = [...residents.slice(0, 6), {kind:'staff', id:'staff-1'}, {kind:'staff', id:'staff-2'}];
  const street = new Group();
  const near = makeCozyPeople(street, crowd, crowd.map(p => residentAppearance(p)), loaded);
  const points = new Map(crowd.map((p, i) => [p.id, new Vector3(i * 2, 0, 0)]));
  await near.ready;
  near.show(points, view(0, 1));
  const original = street.children.slice();
  assert.equal(original.length, crowd.length);
  for (const zoom of [1, 2.4, 2.2, 3, 1]) {
    near.show(points, view(0, zoom));
    assert.ok(crowd.every((_, i) => near.active(i)));
    assert.ok(original.every(model => model.parent === street));
  }
});

test('seated residents have distinct assigned seats, with symmetric entry and exit', () => {
  const occupied = new Set();
  for (const [i, p] of residents.entries()) for (const phase of ['work', 'hobby']) {
    const state = { id: p.id, phase, destination: phase === 'work' ? p.job.at : p.hobby, startsAt: 0, endsAt: 30000 };
    const seat = seatOf(state);
    if (!seat) continue;
    assert.ok(!p.usesWheelchair);
    const position = new Vector3();
    assert.ok(['sit', 'read'].includes(dailyPosition(state, 15, 15000, {}, i, position)));
    assert.ok(position.distanceTo(seat.path.at(-1)) < 1e-6);
    const key = position.toArray().join(',');
    assert.ok(!occupied.has(key));
    occupied.add(key);
    for (const time of [0, 3000, 4999, 5000, 5500]) {
      const other = new Vector3();
      dailyPosition(state, 0, time, {}, i, position);
      dailyPosition(state, 0, state.endsAt - time, {}, i, other);
      assert.ok(position.distanceTo(other) < 1e-6);
    }
  }
  assert.ok(occupied.size >= 20);
});
