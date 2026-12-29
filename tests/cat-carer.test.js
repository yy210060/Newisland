import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {createCarer} from '../src/cat-carer.js';
import {carerWalk} from '../src/carer-walk.js';

function place(rig,seconds,still=false){
  const step=carerWalk(seconds,still);
  rig.position.set(step.x,step.y,step.z);
  rig.rotation.y=step.angle;
  rig.userData.pose({...step,seconds,still});
  rig.updateMatrixWorld(true);
  return step;
}

test('the carer is a single scenery mesh without a profile or click target',()=>{
  const rig=createCarer();
  place(rig,16);
  const meshes=[];
  rig.traverse(node=>{
    if(node.isMesh)meshes.push(node);
    assert.deepEqual(Object.keys(node.userData),node===rig?['pose']:[]);
  });
  assert.equal(meshes.length,1);
  assert.ok(meshes[0].isSkinnedMesh);
  const head=rig.getObjectByName('head').getWorldPosition(new Vector3());
  const ray=new Raycaster(head.add(new Vector3(0,0,2)),new Vector3(0,0,-1));
  assert.deepEqual(ray.intersectObject(rig,true),[]);
});

test('the skeleton stays finite through walking, crouching and turning, with alternating steps',()=>{
  const rig=createCarer(),{skeleton}=rig.getObjectByProperty('isSkinnedMesh',true);
  const left=rig.getObjectByName('shoe-1'),right=rig.getObjectByName('shoe1');
  let min=0,max=0;
  for(let i=0;i<=800;i++){
    const {motion}=place(rig,i/20);
    skeleton.update();
    assert.ok(skeleton.boneMatrices.every(Number.isFinite));
    if(motion===1){
      const stride=left.position.z-right.position.z;
      min=Math.min(min,stride);
      max=Math.max(max,stride);
    }
  }
  assert.ok(min<-.2&&max>.2);
});

test('the stream falls from the pitcher into the water bowl and vanishes in reduced motion',()=>{
  const rig=createCarer(),water=rig.getObjectByName('water');
  for(const t of [15.8,16,16.8]){
    place(rig,t);
    const spout=rig.getObjectByName('pitcher').localToWorld(new Vector3(.064,.101,.197));
    const end=water.localToWorld(new Vector3(0,1,0));
    assert.ok(water.scale.x>.9&&water.scale.z>.9);
    assert.ok(water.getWorldPosition(new Vector3()).distanceTo(spout)<.01);
    assert.ok(spout.y>end.y+.05);
    assert.ok(end.distanceTo(new Vector3(.70,.26,-.59))<.02);
  }
  place(rig,16,true);
  assert.ok(water.scale.x<.001&&water.scale.z<.001);
});

test('the single jug stays on the windowsill except when the carer picks it up to pour',async()=>{
  const {createVeranda}=await import('../src/cat-veranda.js');
  const {teaStop}=await import('../src/carer-walk.js');
  const room=createVeranda(),jug=room.getObjectByName('garden-pitcher');
  const hand=room.getObjectByName('palm-1'),rim=new Vector3(),palm=new Vector3();
  const shelf=jug.position.clone(),last=shelf.clone();
  assert.equal(jug.parent,room);
  assert.equal(room.getObjectByName('pitcher').children.length,0);
  let raised=false;
  for(let frame=0;frame<240;frame++){
    const t=13+frame/30,pose=carerWalk(t);
    room.userData.update(t,false,false,null,false,14);
    assert.ok(last.distanceTo(jug.position)<.026);
    last.copy(jug.position);
    if(pose.pour>0){
      assert.equal(pose.grip,1);
      jug.localToWorld(rim.set(-.144,.004,0));
      hand.getWorldPosition(palm);
      assert.ok(palm.distanceTo(rim)<.001);
      raised ||= jug.position.y>shelf.y+.1;
    }else{
      assert.ok(shelf.equals(jug.position));
      assert.equal(jug.quaternion.w,1);
    }
  }
  assert.ok(raised);
  for(const care of [null,{clock:0,distance:teaStop,stop:1,motion:0,pat:{offer:1,stroke:.5,touch:1}}]){
    room.userData.update(38,false,false,null,false,14,care);
    assert.ok(shelf.equals(jug.position));
    assert.equal(carerWalk(38,false,{},care).grip,0);
    assert.ok(hand.getWorldPosition(palm).distanceTo(shelf)>2);
  }
  room.userData.update(16,true,false,null,false,14);
  assert.ok(shelf.equals(jug.position));
});
