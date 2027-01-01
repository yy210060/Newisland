import assert from 'node:assert/strict';
import test from 'node:test';
import {Group} from 'three';
import {nightBatch, windowSchedule} from '../src/night-lighting.js';

test('all windows and porches share one occupancy read per resident, even for a falsy answer',()=>{
  const home=new Group();
  home.userData.exterior='villa';
  for(const z of [-2,2]){
    const batch=nightBatch([0,1,2,3].map(x=>({x,y:2,z,w:.4,h:.4,d:.02})));
    batch.userData.windowPanes=[0,1,2];
    batch.userData.units=[1,2,1,1];
    home.add(batch);
  }
  const update=windowSchedule(home,[0,'second'].map((id,i)=>({id,home:'villa',floor:0,room:i+1})));
  const reads=[];
  let first;
  const lookup=id=>{
    reads.push(id);
    return id===0?first:'read';
  };
  // The same callback, minute and exposure can give a new answer on each tick.
  for(first of [undefined,'meal',false,'read',null,0,'','sleep','read']){
    reads.length=0;
    update(123,lookup);
    assert.deepEqual(reads,[0,'second']);
    const lit=first&&first!=='sleep'?1:0;
    for(const batch of home.children){
      assert.deepEqual([...batch.geometry.attributes.awake.array],[lit,1,lit,0]);
      assert.equal(batch.instanceColor.getX(3)>.5,Boolean(lit));
    }
  }
});
