import assert from 'node:assert/strict';
import test from 'node:test';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { shopStop, shuttleRoadPoint, shuttleStep } from '../src/okinawa.js';
import { transitPace } from '../src/transit-pace.js';
import { createTransit } from '../src/transport.js';
import { shuttleTimes } from '../src/travel-schedule.js';

const { board, shop, leaveShop, airport } = shuttleTimes;
const transit = createTransit();
const bus = transit.moving.get('shuttle');
const update = (seconds, reduced = false) => transit.update(0, 0, seconds, reduced);

test('shuttle follows the published journey and keeps its step aligned at both kerbs', () => {
  const expected = new Vector3(), previous = new Quaternion();
  let outboundLean = 0, inboundLean = 0;
  for (let frame = 0; frame <= (airport + 14 - board) * 20; frame++) {
    const time = board + frame / 20;
    const outbound = MathUtils.clamp((time - board) / (shop - board), 0, 1);
    const inbound = MathUtils.clamp((time - leaveShop) / (airport - leaveShop), 0, 1);
    shuttleRoadPoint(shopStop * (transitPace(outbound) - transitPace(inbound)), expected);
    update(time);
    assert.ok(bus.position.distanceTo(expected) < 1e-9);
    if (frame) assert.ok(previous.angleTo(bus.quaternion) < .07, 'no abrupt rotations');
    previous.copy(bus.quaternion);
    const roll = bus.rotation.z;
    assert.ok(Math.abs(roll) <= .048);
    if (time < shop) outboundLean = Math.min(outboundLean, roll);
    else if (time > leaveShop && time < airport) inboundLean = Math.max(inboundLean, roll);
    else assert.equal(roll, 0);
  }
  assert.ok(outboundLean < -.02 && inboundLean > .005);
  for (const [time, turn, returning] of [[null, 0, false], [board, 0, false], [shop, shopStop, false],
    [leaveShop, shopStop, true], [airport, 0, true]]) {
    update(time);
    const step = shuttleStep(turn, returning);
    const heading = bus.rotation.y;
    assert.ok(Math.abs(step.x - bus.position.x - .74 * Math.sin(heading) - .44 * Math.cos(heading)) < 1e-8);
    assert.ok(Math.abs(step.z - bus.position.z - .74 * Math.cos(heading) + .44 * Math.sin(heading)) < 1e-8);
  }
});

test('shuttle settles at rest, transfers weight gently, and disables suspension motion in reduced mode', () => {
  for (const [start, end] of [[board, shop], [leaveShop, airport]]) {
    for (const t of [start, start + 1, end - 1, end]) {
      update(t, true);
      const neutral = bus.rotation.x;
      assert.equal(bus.rotation.z, 0);
      update(t);
      const pitch = bus.rotation.x - neutral;
      assert.ok(Math.abs(pitch) <= .017);
      if (t === start || t === end) assert.equal(pitch, 0);
      else if (t === start + 1) assert.ok(pitch < -.005);
      else assert.ok(pitch > .005);
      const pose = bus.quaternion.clone();
      update(null);
      update(t);
      assert.ok(pose.equals(bus.quaternion), 'resume without dependence on frame history');
    }
  }
});

test('axle sampling smooths steering across sampled road segments at 60 Hz', () => {
  const front = new Vector3(), rear = new Vector3();
  const changes = [[], []];
  let previous, velocity;
  for (let frame = 0; frame <= (shop - board) * 60; frame++) {
    const seconds = board + frame / 60;
    const turn = shopStop * transitPace((seconds - board) / (shop - board));
    // Use the original short door-alignment tangent as the comparison.
    shuttleRoadPoint(turn + .001, front).sub(shuttleRoadPoint(turn - .001, rear));
    update(seconds);
    const yaw = [Math.atan2(front.x, front.z), bus.rotation.y];
    if (previous) {
      const delta = yaw.map((v, i) => Math.atan2(Math.sin(v - previous[i]), Math.cos(v - previous[i])));
      if (velocity) delta.forEach((v, i) => changes[i].push(Math.abs(v - velocity[i])));
      velocity = delta;
    }
    previous = yaw;
  }
  const [baseline, smoothed] = changes.map(values => values.sort((a, b) => a - b)[Math.floor(values.length * .95)]);
  assert.ok(smoothed < baseline / 2);
});
