import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { fixedOutlineFrame, overviewFrame } from '../src/map-view.js';

test('the overview reuses static outline projections without stale framing after zoom, rotation or UI changes', () => {
  const points = [new Vector3(18, 5, -7), new Vector3(-31, 0, 43), new Vector3(32, 0, 20)];
  const fit = fixedOutlineFrame(points);
  const view = { width: 390, height: 630, top: 135, bottom: 60 };
  const angle = new Vector3(21, 125, 91).normalize();
  const original = fit(angle, view);
  assert.deepEqual(original, overviewFrame(points, angle, view));
  assert.strictEqual(fit(angle.clone(), { ...view }), original);
  for (const change of [{top: 52}, {bottom: 205}, {width: 816}, {height: 504}, {right: 320}, {}]) {
    const before = fit(angle, view);
    Object.assign(view, change);
    if (!Object.keys(change).length) angle.x *= -1;
    assert.notEqual(fit(angle, view), before);
    assert.deepEqual(fit(angle, view), overviewFrame(points, angle, view));
  }
});
