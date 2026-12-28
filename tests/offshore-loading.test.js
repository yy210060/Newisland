import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { makeOffshoreTraffic, passageAt } from '../src/offshore.js';

function experiment(seed) {
  const requested = [];
  const traffic = makeOffshoreTraffic(seed, undefined, (name, parent) => {
    const { promise, resolve } = Promise.withResolvers();
    requested.push({ name, parent, deliver(ok = true) {
      const hull = new Group();
      if (ok) parent.add(hull);
      resolve(ok ? hull : null);
      return promise;
    } });
    return promise;
  });
  return { ...traffic, requested, wake: traffic.group.getObjectByName('vessel-wake') };
}

test('ship requests respect reduced motion and prepare the next passage before it crosses the screen', async () => {
  for (const seed of [0, 1, 2, 8, 67]) {
    const { requested, update, wake } = experiment(seed);
    for (let t = 0; t < 200; t++) update(t, true);
    assert.equal(requested.length, 0);
    for (let t = 0; t < 70; t++) update(t, false);
    assert.deepEqual(requested.map(entry => entry.name), ['atlas-' + passageAt(32, seed).kind + '-ship']);
    for (let t = 70; t <= 105; t += .25) {
      update(t, false);
      if (requested.length === 2) {
        assert.equal(wake.visible, false);
        assert.ok(passageAt(t+15, seed));
        assert.equal(passageAt(t+14.74, seed), null);
        break;
      }
    }
    assert.equal(requested.length, 2);
    assert.equal(requested[1].name, 'atlas-' + passageAt(112, seed).kind + '-ship');
    update(112, false);
    assert.ok(!wake.visible);
    await requested[1].deliver();
    assert.ok(wake.visible);
    update(112, true);
    await requested[0].deliver();
    assert.ok(!wake.visible);
    assert.ok(requested.every(({parent}) => !parent.visible));
    for (let t = 112; t < 480; t++) update(t, false);
    assert.equal(requested.length, 2);
  }
});

test('a failed transfer builds a fallback only when needed, with no detached wake', async () => {
  const { requested, update, wake } = experiment(3);
  update(15, false);
  assert.ok(!wake.visible);
  await requested[0].deliver(false);
  assert.ok(requested[0].parent.visible && wake.visible);
  update(80, false);
  assert.ok(!wake.visible);
});
