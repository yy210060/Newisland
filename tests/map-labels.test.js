import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coversLand } from '../src/map-labels.js';

test('overview labels exclude land and its safety margin while using triangular bays', () => {
  const hull = { x: 0, y: 0, w: 50, h: 50, vertices: [{ x: 0, y: 0 }, { x: 50, y: 0 }, { x: 0, y: 50 }] };
  assert.equal(coversLand({ x: 12, y: 20, w: 15, h: 16 }, hull), true);
  assert.equal(coversLand({ x: 13, y: -12, w: 17, h: 10 }, hull), true);
  assert.equal(coversLand({ x: 37, y: 37, w: 10, h: 10 }, hull), false);
  assert.equal(coversLand({ x: 55, y: 10, w: 20, h: 10 }, hull), false);
});
