import test from 'node:test';
import assert from 'node:assert/strict';
import {hillCourse,hillSide,hillHalfWidth,lakeLoop} from '../src/ekiden-hill.js';
import {footPath} from '../src/routes.js';
import {railPoint} from '../src/rail-geometry.js';

test('Hakone climbs from the existing beach, on a continuous graded course including the inside of each bend',()=>{
  const course=hillCourse();
  assert.ok(course[0].equals(footPath('environment:4','beach-island:0',true,true).at(-1)));
  assert.ok(course.at(-1).y>7);
  const rails=Array.from({length:360},(_,i)=>railPoint(i/360));
  for(const [i,p] of course.entries()){
    assert.ok(rails.every(q=>p.distanceTo(q)>8));
    if(!i)continue;
    const a=course[i-1],b=p,sa=hillSide(course,i-1),sb=hillSide(course,i);
    assert.ok(p.distanceTo(a)<.38);
    assert.ok(b.y>=a.y);
    for(const side of [-hillHalfWidth,hillHalfWidth]){
      const edge=a.clone().addScaledVector(sa,side),next=b.clone().addScaledVector(sb,side);
      const run=Math.hypot(next.x-edge.x,next.z-edge.z);
      assert.ok(run>.06);
      assert.ok((b.y-a.y)/run<=1/12);
    }
    for(let j=0;j<i-11;j++){
      const q=course[j];
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>2*hillHalfWidth);
    }
  }
});
test('the lakeshore lap closes exactly on the finish straight and follows a level bank',()=>{
  const path=hillCourse(),lap=lakeLoop();
  const i=path.findIndex(p=>p.equals(lap[0]));
  assert.ok(i>=0&&path[i].distanceTo(path.at(-1))>5);
  assert.ok(lap.at(-1).equals(lap[0]));
  for(const [n,p] of lap.entries()){
    assert.ok(Math.abs(p.y-path.at(-1).y)<.001);
    if(n)assert.ok(p.distanceTo(lap[n-1])<.4);
    assert.ok(p.z<125);
  }
});
