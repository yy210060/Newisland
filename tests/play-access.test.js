import {legs,roadY} from '../src/west-bay.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {walkLoop} from '../src/routes.js';
import {parkID,parkBridge,parkLanding,parkOrigin} from '../src/play/site.js';
import {createWalkGround} from '../src/walk-ground.js';
import {groundById} from '../src/islands.js';

test('school promenade connects to the sports park without steps or an elevator',()=>{
  const ground=createWalkGround([],null,()=>false);
  assert.ok(parkBridge[0].distanceTo(walkLoop('learning-island')[2])<.01);
  let height=1.7;
  for(let i=1;i<parkBridge.length;i++){
    const a=parkBridge[i-1],b=parkBridge[i];
    assert.ok(Math.abs(a.y-b.y)*12<Math.hypot(a.x-b.x,a.z-b.z));
    for(let j=0;j<=5;j++){
      const p=a.clone().lerp(b,j/5);
      const hit=ground.sample(p.x,p.z,height);
      assert.ok(hit&&Math.abs(hit.y-p.y)<.01,'unreachable at '+p.toArray());
      height=hit.y;
      if(legs[2].some(q=>Math.hypot(q.x-p.x,q.z-p.z)<2.25))assert.ok(p.y-.24>roadY+1.5);
    }
  }
  for(const q of legs.flat())assert.ok(Math.hypot(Math.max(0,Math.abs(q.x-parkOrigin.x)-13),Math.max(0,Math.abs(q.z-parkOrigin.z)-16))>3);
  for(let z=parkLanding.z;z<parkOrigin.z+15.5;z+=.05)assert.equal(ground.sample(parkOrigin.x,z,1.7)?.area,parkID);
  assert.equal(ground.sample(parkOrigin.x+8.7,parkOrigin.z,1.7),null);
  for(const island of groundById.values()){
    const dx=Math.max(0,Math.abs(parkOrigin.x-island.x)-13);
    const dz=Math.max(0,Math.abs(parkOrigin.z-island.z)-16);
    assert.ok(Math.hypot(dx,dz/island.along)>island.radius,island.id);
  }
});
