import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene,Vector3} from 'three';
import {photoSession} from '../src/photo-session.js';

test('Both windows use the live vehicle, crop inside the lens and restore the exterior even if rendering fails',()=>{
 const scene=new Scene(), group=new Group(), train=new Group(), bus=new Group();
 train.name='coastal-rail-car-0';
 train.position.set(24,2,81);
 bus.position.set(-69,1.53,24);
 group.add(train,bus);scene.add(group);
 const session=photoSession(scene,{group,bay:{vehicle:bus,state:{forward:false}}});
 const sky=new Vector3(-1,.1,0);
 assert.equal(session.active,false);
 for(const mode of ['bus','train']){
   const vehicle=mode==='bus'?bus:train;
   session.set(mode,0,303);
   session.aim(303,1.7,sky);
   assert.ok(session.view.position.distanceTo(vehicle.position)<2);
   const pos=session.view.position.clone();
   assert.throws(()=>session.paint(()=>{
     assert.equal(vehicle.visible,false);
     assert.equal(scene.children.length,2);
     const trim=scene.children[1];
     trim.updateMatrixWorld();
     assert.ok(trim.position.clone().project(session.view).z<1);
     throw Error('test render');
   }),/test render/);
   assert.ok(vehicle.visible);
   assert.deepEqual(scene.children,[group]);
   session.set(mode,28,303);
   session.aim(303,1.7,sky);
   assert.ok(pos.equals(session.view.position));
 }
 session.set('free',0,303);
 assert.equal(session.active,false);
 session.dispose();
});
