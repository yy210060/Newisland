import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { makeInshoreWake, poseInshoreBoat } from '../src/boat-art.js';
import { seaLevel } from '../src/ocean.js';
import { makeOffshoreTraffic } from '../src/offshore.js';

test('wake responds to horizontal travel and freezes with the simulation clock', () => {
  const boat = new Group(), wake = makeInshoreWake();
  boat.userData.transport = 'duck';
  const { speed, flow } = wake.material.uniforms;
  const step = (t, z, moving = true, reduced = false) => {
    boat.position.set(0, .5, z);
    poseInshoreBoat(boat, wake, t, moving, reduced);
  };
  step(0, 0, false);
  step(.25, .08);
  const slow = speed.value;
  step(.50, .98);
  assert.ok(slow > 0 && speed.value > slow);
  const frozen = [speed.value, flow.value];
  step(.50, .98);
  assert.deepEqual([speed.value, flow.value], frozen);
  step(.75, .98);
  assert.ok(speed.value < slow);
  assert.equal(flow.value, frozen[1], 'bobbing in place does not add distance');
  step(1, 1.88, false);
  assert.equal(speed.value, 0);
  assert.equal(wake.visible, false);
  step(1.25, 2.78, true, true);
  assert.equal(flow.value, 0);
  assert.equal(wake.visible, false);
  step(40, 29);
  assert.equal(flow.value, 0, 'no trail across a clock discontinuity');
});

test('carved inshore hulls have draft during every swell, only the motor boat has prop wash', () => {
  for (const kind of ['sail', 'ferry']) {
    const boat = new Group(), wake = makeInshoreWake();
    boat.userData.transport = kind;
    for (let n = 0; n < 50; n++) {
      boat.position.set(0, -.11, n * .06);
      poseInshoreBoat(boat, wake, n / 10, true, false);
      assert.ok(boat.position.y - .14 < seaLevel && boat.position.y + .42 > seaLevel);
      assert.equal(wake.material.uniforms.motor.value > 0, kind === 'ferry');
    }
    assert.equal(wake.geometry.index.count, 6, 'one quad per vessel');
  }
});

test('offshore wake stays behind either travel heading and resets between voyages', () => {
  const headings = new Set();
  for (let seed = 0; seed < 12; seed++) {
    const traffic = makeOffshoreTraffic(seed);
    const wake = traffic.group.getObjectByName('vessel-wake');
    traffic.update(15, false);
    const x = wake.position.x;
    traffic.update(15.2, false);
    const sign = Math.sign(wake.position.x - x);
    headings.add(sign);
    assert.equal(Math.sign(Math.sin(wake.rotation.y)), sign);
    assert.ok(wake.material.uniforms.flow.value > 0);
    traffic.update(81, false);
    assert.ok(!wake.visible);
    traffic.update(108, false);
    assert.equal(wake.material.uniforms.flow.value, 0);
  }
  assert.deepEqual(headings, new Set([-1, 1]));
});
