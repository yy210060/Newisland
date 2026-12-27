import test from 'node:test';
import assert from 'node:assert/strict';
import { qualityName, renderBudget, resolution, frameDeadline, unfoldExhibits } from '../src/render-quality.js';

const names = ['eco', 'standard', 'fine', 'ultra'];

test('stored quality has a safe default and clear motion and shadow limits', () => {
  for (const invalid of ['__proto__', 'toString', null, false, {}]) assert.equal(qualityName(invalid), 'standard');
  assert.equal(renderBudget('eco', true).shadow, 0);
  assert.equal(renderBudget('standard', true).interval, 1000 / 30);
  assert.deepEqual(names.map(name => renderBudget(name, false).shadow), [0, 1024, 1536, 2048]);
});

test('pixel budgets remain bounded and scale up across map, interior and mobile views', () => {
  for (const compact of [true, false]) for (const dpr of [1, 1.5, 2, 3]) for (const area of [360 * 780, 3840 * 2160]) {
    for (const near of [true, false]) for (const inside of [true, false]) {
      let previous = 0;
      for (const name of names) {
        const density = resolution(name, compact, near, inside, dpr, area);
        assert.ok(density >= previous);
        assert.ok(density ** 2 * area < renderBudget(name, compact).maxPixels + 1);
        previous = density;
      }
    }
  }
});

test('a pending refresh cannot build a backlog while a quiet exhibit is open', () => {
  for (const name of names) {
    const { interval, mobileFps } = renderBudget(name, true);
    let due = 0, frames = 0;
    for (let tick = 0; tick < 1200; tick++) {
      const now = tick * 1000 / 120;
      const deadline = frameDeadline(now, due, interval);
      if (deadline !== null) {
        due = deadline;
        frames++;
      }
      assert.ok(due <= now + interval + .51);
    }
    assert.ok(Math.abs(frames - mobileFps * 10) <= 1);
    assert.equal(frameDeadline(40000, due, interval), 40000 + interval);
  }
});

test('resuming an interrupted exhibit reaches full scale for every satellite', () => {
  const islands = Array.from({ length: 4 }, () => ({ scale: { setScalar(v) { this.value = v; } } }));
  assert.equal(unfoldExhibits(islands, 180), false);
  assert.ok(islands[0].scale.value > islands[2].scale.value);
  assert.equal(unfoldExhibits(islands, 6000), true);
  for (const island of islands) assert.equal(island.scale.value, 1);
});
