import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeWindFlags } from '../src/wind-flags.js';

test('a changing wind bends the cloth while its hoist stays fixed', () => {
  const flags = makeWindFlags();
  const head = flags.group.getObjectByName('wind-flag-1').children.at(-1);
  const points = head.children[0].geometry.getAttribute('position');
  const [x, y, z] = points.array.slice(0, 3);
  const initialFreeEnd = points.getY(22);
  flags.weather({ wind: 19, windDirection: 90 });
  flags.update(1.25, false);
  assert.ok(points.array.every(Number.isFinite));
  assert.deepEqual(Array.from(points.array.slice(0, 3)), [x, y, z]);
  assert.ok(points.getY(22) > initialFreeEnd);
  assert.equal(head.rotation.y, -Math.PI);
  flags.update(1.6, true);
  const reducedEnd = points.getZ(22);
  flags.update(2.4, true);
  assert.equal(points.getZ(22), reducedEnd);
});
