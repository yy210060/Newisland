import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMountainScenery} from '../src/mountain-scenery.js';
import {ranges} from '../src/islands.js';
import {setNightLights} from '../src/night-lighting.js';

const parts=[];
const range=ranges.find(r=>r.profile==='qixing');
const {group}=buildMountainScenery({part:(...args)=>parts.push(args),lamp(){}},range,()=>{});

test('the Jiufen tea gallery leaves the Shuqi staircase and ticket queue open',()=>{
  // The landing between the buildings stays open up to head height.
  for(const [x,y,z] of [[5.36,7.68,-6.5],[5.36,7.68,-7.72],[5.36,7.68,-8.54],
    ...[5.9,6.4,6.9,7.4,7.9].map(x=>[x,7.68,-5.95]),
    [3.0,7.5883,-5.91],[3.74,7.5883,-5.91],[3.74,7.889,-7.24]]) {
    for(const [shape,a,b,c,w,h,d] of parts){
      if(shape!=='box'||Math.abs(x-a)>=w/2+.12||Math.abs(z-c)>=d/2+.12)continue;
      assert.ok(b+h/2<y+.12||b-h/2>y+.88,JSON.stringify({x,y,z,a,b,c,w,h,d}));
    }
  }
});

test('the Jiufen lanterns and their light pools switch together at dusk and dawn',()=>{
  const lamps=group.getObjectByName('jiufen-red-lanterns');
  const glow=group.getObjectByName('jiufen-warm-paving');
  assert.ok(lamps.count>20 && lamps.instanceMatrix.array.every(Number.isFinite));
  assert.ok(glow.geometry.attributes.position.array.every(Number.isFinite));
  assert.equal(glow.material.depthWrite,false);
  for(const on of [true,false]){
    setNightLights(group,on);
    assert.equal(lamps.visible,on);
    assert.equal(glow.visible,on);
  }
});
