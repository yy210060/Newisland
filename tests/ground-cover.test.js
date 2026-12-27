import test from 'node:test';
import assert from 'node:assert/strict';
import { groundById, ranges } from '../src/islands.js';
import { naturalCoverage, usesNaturalSurface } from '../src/city-surfaces.js';
import { hasRelief, relief } from '../src/relief.js';
import { plantRidges } from '../src/ridge-planting.js';
import { layoutConstraints, publicPlotFits, districtPlots } from '../src/district-layout.js';
import { buildPocketDetails } from '../src/pocket-details.js';
import { urbanPlots } from '../src/city-beautification.js';
import { promenade } from '../src/promenade.js';
import { scooterClearings } from '../src/scooter-bridge.js';

test('ridge planting repeats exactly and clears shorelines, footways and buildings', () => {
  for (const island of [...groundById.values(), ...ranges]) {
    const { id } = island;
    const clearings = [...scooterClearings(id), ...(urbanPlots[id] ?? []),
      ...buildPocketDetails({part(){}}, island)];
    const plot = districtPlots[id];
    if (plot) clearings.push({local: plot.slice(0,2), size: plot.slice(2)});
    function render(sites) {
      const parts = [];
      plantRidges({part: (...args) => parts.push(args)}, island, sites);
      return parts;
    }
    const plants = render(clearings);
    if (!hasRelief(id)) {
      assert.equal(plants.length, 0);
      continue;
    }
    assert.ok(plants.length > 0 && plants.length <= 24, id);
    assert.deepEqual(render(clearings), plants, id);
    assert.equal(render([{local:[0,0], size:[100,100]}]).length, 0);
    const safe = layoutConstraints(island);
    safe.boxes.push(...clearings.map(p => [...p.local, ...p.size]));
    const { loop } = promenade(island);
    for (let j = 1; j < loop.length; j++) {
      safe.protectedRoutes.push({line: [loop[j-1], loop[j]], width: 1.76});
    }
    for (const [shape, x, y, z, w, h, d] of plants) {
      const span = Math.max(w, d);
      assert.ok(shape === 'canopy' && h < .60 && Number.isFinite(y), id);
      assert.ok(relief(id,x,z) > .006 && publicPlotFits(island, [x,z,span,span], safe), id);
    }
  }
});

test('ground cover fades inward on slopes and in the three planted districts', () => {
  for (const [id, x, z, radius] of [
    ['plaza', -13, 2, 2.66],
    ['environment', 4, -.9, 3.7],
    ['indigenous', -4, -5.1, 3.5],
    ['okinawa', -8, -15, 13]
  ]) {
    const island = groundById.get(id);
    const coverage = naturalCoverage(island);
    let previous = coverage(x, z);
    assert.equal(previous, 1, id);
    let blended = 0;
    for (let i = 1; i <= 105; i++) {
      const px = x + radius * i / 100;
      const weight = coverage(px, z);
      assert.ok(weight <= previous && weight >= 0, id);
      if (weight > 0 && weight < 1) blended++;
      if (i > 100) assert.equal(weight, 0, id);
      previous = weight;
    }
    assert.ok(blended >= 10, id);
  }
});

test('the visual blend never expands planting into paved space', () => {
  for (const island of groundById.values()) {
    const { id, biome, radius } = island;
    const coverage = naturalCoverage(island);
    for (let x = -radius; x <= radius; x += .4) for (let z = -radius; z <= radius; z += .4) {
      const planted = relief(id, x, z) > .006 || biome === 'village' ||
        (biome === 'beach' && z > .14) ||
        (biome === 'okinawa' && ((x + 8) / 13) ** 2 + ((z + 15) / 11) ** 2 < 1) ||
        (id === 'environment' && ((x - 4) / 3.7) ** 2 + ((z + .9) / 2.9) ** 2 < 1) ||
        (id === 'indigenous' && ((x + 4) / 3.5) ** 2 + ((z + 5.1) / 2.8) ** 2 < 1);
      const weight = coverage?.(x, z) ?? 0;
      assert.ok(weight >= 0 && weight <= 1, id);
      assert.equal(weight > 0, planted, id);
      assert.equal(usesNaturalSurface(island, x, z), planted, id);
    }
  }
  assert.equal(naturalCoverage(groundById.get('airport-island')), null);
  assert.equal(naturalCoverage(groundById.get('beach-island'))(0, .14), 0);
  for (const range of ranges) assert.equal(naturalCoverage(range)(0, 0), 1);
});
