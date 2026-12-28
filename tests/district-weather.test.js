import assert from 'node:assert/strict';
import test from 'node:test';
import { Color } from 'three';
import { weatherSites } from '../src/district-weather.js';
import { makeLandmarks } from '../src/models.js';
import { createWeatherLight } from '../src/weather-light.js';
import { showPavementDetails, pavementRain } from '../src/streets.js';
import { skyState } from '../src/sky-clock.js';
import { atmosphere } from '../src/atmosphere.js';
import { memorialId } from '../src/memorial.js';

test('rain pools persist longer after a downpour, dry inside and preserve the live clock across previews',()=>{
  const air={rainRate:8,wet:true,horizon:new Color(),zenith:new Color()};
  const sample=(seconds,inside=false,preview=false)=>showPavementDetails(1,inside,air,seconds*1000,preview,10);
  assert.equal(sample(0),1);
  air.wet=false;
  assert.equal(sample(60),1);
  assert.equal(sample(61,true),0);
  assert.equal(sample(68,false,true),0);
  assert.equal(sample(75),1);
  assert.equal(pavementRain.value.z,1);
  assert.equal(sample(135),.5);
  assert.equal(pavementRain.value.y,0);
  assert.ok(pavementRain.value.z>0);
  assert.equal(sample(195),0);
});

test('seasonal close effects anchor to current geometry, respect reduced motion and cap mobile batches',()=>{
  const art=makeLandmarks(()=>{});
  art.updateMatrixWorld(true);
  const {trees,roofs}=weatherSites(art);
  assert.ok(trees.length>10 && roofs.length>10);
  assert.ok([...trees,...roofs].every(r=>r.id!==memorialId));
  const light=createWeatherLight(()=>1,art);
  const sky=(time,rain)=>{
    const ms=Date.parse(time),data={code:rain?61:0,cloud:68,rain,wind:10,windDirection:270};
    const state=skyState(ms,data);
    light.sky(ms,state,atmosphere(state,data),data);
  };
  const tree=trees.find(r=>r.id==='soochow'), roof=roofs.find(r=>r.id==='soochow');
  const frame=(focus,t=19,still=false,close=true,compact=false)=>light.frame(t,still,close,focus,compact);
  sky('2027-09-01T00:00:00+08:00',8);
  frame(tree,2,true);
  frame(roof,3,false,false);
  assert.equal(light.group.children.length,1);
  frame(tree,4);
  const autumn=light.group.getObjectByName('autumn-leaves');
  const wet=light.group.getObjectByName('rain-on-roofs');
  const matrix=m=>m.instanceMatrix.array.slice(0,m.count*16);
  assert(autumn.visible && autumn.count>0 && autumn.count<=36);
  assert(matrix(autumn).every(Number.isFinite));
  const before=matrix(autumn);
  frame(tree,5);
  assert.notDeepEqual(before,matrix(autumn));
  frame(tree,4);
  assert.deepEqual(before,matrix(autumn));
  frame(roof);
  assert(wet.visible && wet.count>0 && wet.count<=72);
  for(let i=0;i<wet.count;i++){
    const [x,y,z]=matrix(wet).slice(i*16+12,i*16+15);
    assert(roofs.some(r=>Math.abs(y-r.y)<.002&&Math.abs(x-r.x)<=r.w/2&&Math.abs(z-r.z)<=r.d/2));
  }
  frame(roof,19,false,true,true);
  assert(wet.count<=22 && autumn.count<=12);
  frame(tree,20,true);
  assert(!autumn.visible&&!wet.visible);
  frame(tree,20,false,false);
  assert(!autumn.visible&&!wet.visible);
  sky('2027-08-31T23:59:59+08:00',0);
  frame(tree,25);
  assert(!autumn.visible&&!wet.visible);
});
