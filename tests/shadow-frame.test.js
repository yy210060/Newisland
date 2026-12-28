import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {taipeiBearing} from '../src/sky-clock.js';
import {alignShadow,shadowDue} from '../src/shadow-frame.js';
test('Taipei sunlight rises in the east, sets in the west and climbs higher in summer',()=>{
  const noon=day=>taipeiBearing(day,.5,false,0).elevation*180/Math.PI;
  assert(noon('2026-06-21')>87 && Math.abs(noon('2026-12-21')-41.5)<1);
  assert(Math.sin(taipeiBearing('2026-09-22',.15,false,0).azimuth)>.6);
  assert(Math.sin(taipeiBearing('2026-09-22',.85,false,0).azimuth)<-.6);
});
test('projected pixels stay locked in light space and motion stops when paused',()=>{
  const dir=new Vector3(-.65,1,.42),x=new Vector3().crossVectors(new Vector3(0,1,0),dir).normalize();
  for (const px of [1024,1536,2048]){
    const target=new Vector3(16.33,3.3,8.45);
    const center=alignShadow(new Vector3(),target,dir,px);
    const bucket=center.dot(x)*px/44;
    assert.ok(Math.abs(bucket-Math.round(bucket))<1e-6 && center.distanceTo(target)<.04);
  }
  assert(!shadowDue(200,0,false,false));
  assert(shadowDue(1.13,1,false,true) && !shadowDue(1.13,1,true,true));
});
