import assert from 'node:assert/strict';
import test from 'node:test';
import {makeLandmarks} from '../src/models.js';
import {entranceSensors} from '../src/sliding-doors.js';
import {Vector3} from 'three';
import {placesById,buildingAccess} from '../src/places.js';
import {groundById} from '../src/islands.js';

test('sensors slide the panel, handle and glazing together, hold, then return without drift',()=>{
  const root=makeLandmarks();
  root.updateMatrixWorld(true);
  const tick=entranceSensors(root);
  const seen=new Set();
  root.traverse(group=>{
    if(!group.userData.doorSensor)return;
    const p=placesById.get(group.userData.place),g=groundById.get(p.island);
    const pos=new Vector3(...buildingAccess(p).door).add(new Vector3(g.x,0,g.z));
    const sensor=new Vector3(...group.userData.doorSensor).applyMatrix4(group.matrixWorld);
    assert.ok(sensor.distanceTo(pos)<.5,p.id);
    seen.add(p.id);
    const batches=group.children.filter(b=>b.userData.sliding);
    const check=amount=>{
      for(const b of batches)for(const {index,x,slide} of b.userData.sliding){
        assert.ok(Math.abs(b.instanceMatrix.array[index*16+12]-x-amount*slide)<.0001,p.id);
      }
    };
    assert.equal(batches.length,2);
    check(0);tick([pos],.3);check(1);tick([],.25);check(1);tick([],.7);check(0);
    tick([pos.clone().add(new Vector3(0,1.62,0))],.45);check(0);
    tick([pos],.01,true);check(1);tick([],.8,true);check(0);
  });
  assert.deepEqual(seen,new Set(['school','hospital','villa','villa-east','airport','office']));
});
