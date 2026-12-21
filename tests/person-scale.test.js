import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { residents } from '../src/citizens.js';
import { residentPhase, cycle } from '../src/life-data.js';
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

test('the bedroom transition is gradual even at 30 fps', () => {
  const person = residents.find(p => !p.usesWheelchair);
  const state = { phase: 'commute-work', startsAt: 0 };
  let previous = 1;
  for (let frame = 0; frame <= 90; frame++) {
    const scale = residentScale(person, state, frame * 1000 / 30);
    assert.ok(scale >= previous && scale - previous < .01);
    previous = scale;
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
  art.show(origin, true, positions);
  await ready;
  art.show(origin, true, positions);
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
    art.show(origin, false, positions, person.id);
    pose(mode);
    assert.equal(group.children[0], rig);
    assert.equal(rig.scale.y, initial);
  }
  art.show(new Vector3(10, 0, 0), true, positions);
  assert.equal(group.children[0], rig);
  art.show(new Vector3(12, 0, 0), true, positions);
  assert.equal(group.children.length, 0);
});
