import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {races} from '../src/ekiden-clock.js';
import {course} from '../src/ekiden-course.js';
import {relayCast} from '../src/ekiden-cast.js';
import * as hill from '../src/ekiden-hill.js';

for(const r of races)test(r.en+' exchange and finish stay in three batched draws',()=>{
  const parent=new Group(),path=course(r,hill),cast=relayCast(parent,r,path);
  assert.equal(cast.group.children.length,3);
  const [people]=cast.group.children;
  cast.frame(r.start-500,0);
  const initial=people.count;
  function checkSpacing(){
    cast.targets.forEach((p,i)=>{
      for(const q of cast.targets.slice(i+1))assert.ok(p.distanceTo(q)>.67);
    });
  }
  checkSpacing();
  for(const [i,t] of r.splits[0].entries()){
    for(const dt of [-500,0,500]){
      cast.frame(t+dt,9);
      if(i&&i<path.roads.length)assert.ok(people.count>initial);
      for(const m of cast.group.children){
        assert.ok(m.count>0&&m.count<=m.instanceMatrix.count);
        assert.ok(m.instanceMatrix.array.every(Number.isFinite));
      }
      if(!dt)assert.ok(cast.targets[0].distanceTo(cast.endpoints[i%cast.endpoints.length])<1.05);
    }
  }
  cast.frame(r.finish+500_000,14);
  assert.equal(people.count,initial);checkSpacing();
  cast.dispose();assert.equal(parent.children.length,0);
});
