import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {ferryCurve,sailLoop} from '../src/inshore-lanes.js';
import {groundById} from '../src/islands.js';
import {coastOutline} from '../src/terrain.js';
import {railPoint} from '../src/rail-geometry.js';

test('Inshore vessels stay in open water through every bend and at the turning berth',()=>{
  const points=[...groundById.values()].flatMap(coastOutline);
  const rail=Array.from({length:900},(_,i)=>railPoint(i/900));
  const p=new Vector3();
  for(const ferry of [true,false]){
    let coastGap=Infinity,railGap=Infinity;
    for(let i=0;i<=800;i++){
      if(ferry)ferryCurve.getPointAt(i/800,p);
      else assert.ok(Number.isFinite(sailLoop(i*Math.PI/400,p)));
      for(const q of points)coastGap=Math.min(coastGap,(p.x-q.x)**2+(p.z-q.z)**2);
      for(const q of rail)railGap=Math.min(railGap,(p.x-q.x)**2+(p.z-q.z)**2);
    }
    assert.ok(coastGap>1.75**2);
    assert.ok(railGap>2.1**2);
  }
});
