import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyIslands, districtLinks, ranges } from '../src/islands.js';
import { districtPlots, layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { buildPocketDetails } from '../src/pocket-details.js';
import { bridgePath } from '../src/bridges.js';
import { streetLayout } from '../src/street-layout.js';
import { promenade } from '../src/promenade.js';
import { places,buildingAccess } from '../src/places.js';
import { shopOpening } from '../src/city-life.js';
import { showPavementDetails } from '../src/streets.js';
import { makeTerrain } from '../src/terrain.js';
import { Color } from 'three';

test('future scooter strips clear entrances, lift lobbies, walking loops and public plots',()=>{
  const planned = dailyIslands.filter(i=>streetLayout(i).reserve);
  assert.equal(planned.length,6);
  for (const island of planned) {
    const {reserve,vehicle} = streetLayout(island);
    assert.equal(vehicle,null);
    const safe = layoutConstraints(island);
    safe.protectedRoutes = safe.protectedRoutes.filter(route=>!route.reserved);
    const loop = promenade(island).loop;
    loop.slice(1).forEach((p,i)=>safe.protectedRoutes.push({line:[loop[i],p],width:1.44}));
    const [a,b] = districtLinks.find(([,b])=>b===island.id);
    const lobby = bridgePath(a,b).at(-1);
    safe.boxes.push([lobby.x-island.x,lobby.z-island.z,3.5,3.6],districtPlots[island.id]);
    for(const place of places.filter(p=>p.island===island.id && p.interior)) {
      const [x,,z] = buildingAccess(place).door;
      safe.boxes.push([x,z,1.5,1.5]);
    }
    for(const p of buildPocketDetails({part(){}},island)) safe.boxes.push([...p.local,...p.size]);
    assert.ok(publicPlotFits(island,[...reserve.local,...reserve.size],safe),island.id);
  }
});

test('business hours follow Taipei time and rain film fades over two minutes',()=>{
  const at = h=>Date.parse('2026-02-01T00:00:00+08:00')+h*3600000;
  assert.equal(shopOpening(at(8),16,23),0);
  assert.equal(shopOpening(at(18),16,23),1);
  assert.equal(shopOpening(at(23),16,23),0);
  const air = {wet:true,horizon:new Color(),zenith:new Color()};
  assert.equal(showPavementDetails(1,false,air,0),1);
  air.wet=false;
  assert.equal(showPavementDetails(1,true,air,30000),0);
  assert.equal(showPavementDetails(1,false,air,60000),.5);
  assert.equal(showPavementDetails(1,false,air,120000),0);
});

test('mountains use separate rock palettes with shared noise and GPU program',()=>{
  const materials = ranges.map(i=>makeTerrain(i).children[0].material[1]);
  const shaders = materials.map(m=>{
    const shader={uniforms:{},vertexShader:'',fragmentShader:''};
    m.onBeforeCompile(shader);
    return shader.uniforms;
  });
  assert.equal(new Set(materials.map(m=>m.customProgramCacheKey())).size,1);
  assert.equal(new Set(shaders.map(u=>u.rockColor.value.getHex())).size,4);
  assert.equal(new Set(shaders.map(u=>u.mineral.value)).size,1);
});
