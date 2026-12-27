import test from 'node:test';
import assert from 'node:assert/strict';
import { groundById } from '../src/islands.js';
import { districtPlots, publicPlotFits } from '../src/district-layout.js';
import { plantRidges, addRidgeStones, ridgeStone } from '../src/ridge-planting.js';
import { relief } from '../src/relief.js';
import { terrainSampler } from '../src/terrain.js';
import { buildPocketDetails } from '../src/pocket-details.js';
import { urbanPlots } from '../src/city-beautification.js';
import { scooterClearings } from '../src/scooter-bridge.js';

test('rock gardens stay embedded in the rendered terrain and clear protected spaces', () => {
  const noop = { part() {} };
  let districts = 0;
  for (const island of groundById.values()) {
    const {id} = island;
    const clearings = [...scooterClearings(id), ...(urbanPlots[id] ?? []), ...buildPocketDetails(noop,island)];
    const plot = districtPlots[id];
    if (plot) clearings.push({local:plot.slice(0,2),size:plot.slice(2)});
    const planting = plantRidges(noop,island,clearings);
    if (!planting) continue;
    const {safe,sites} = planting;
    const fixed = { ...safe, boxes:safe.boxes.filter(box=>!sites.some(site=>site.plot===box)) };
    const rocks = [];
    addRidgeStones({part:(...args)=>rocks.push(args)}, island, planting);
    if (!rocks.length) continue;
    districts++;
    assert.ok(rocks.length >= 2 && rocks.length <= 14, id);
    const groundY = terrainSampler(island);
    for (const [shape,x,y,z,w,h,d,,angle] of rocks) {
      assert.equal(shape,'ridgeStone');
      assert.ok(publicPlotFits(island,[x,z,w,w],fixed), id);
      const surface = groundY(x,z);
      assert.ok(surface > y-h*.45 && surface < y+h*.38, id+' rock is detached or buried');
      assert.ok(relief(id,x,z)>.006, id);
      const points = ridgeStone.attributes.position;
      for (let i=0;i<points.count;i++) {
        const u=w*points.getX(i), v=d*points.getZ(i);
        const dx=u*Math.cos(angle)+v*Math.sin(angle), dz=v*Math.cos(angle)-u*Math.sin(angle);
        assert.ok(relief(id,x+dx,z+dz) > .006, id+' stone extends beyond planted ground');
        assert.ok(Math.max(Math.abs(dx),Math.abs(dz)) <= w/2, id+' overhangs the checked footprint');
      }
    }
  }
  assert.ok(districts >= 8);
});
