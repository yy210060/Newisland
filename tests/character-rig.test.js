import test from 'node:test';
import assert from 'node:assert/strict';
import {Bone,Group,Quaternion,Vector3} from 'three';
import {makeLimb} from '../src/character-rig.js';

test('limb solver refreshes ancestors once, even with moving, scaled character roots',()=>{
  const stage=new Group(), model=new Group(), hips=new Bone();
  const upper=new Bone(), lower=new Bone(), foot=new Bone();
  stage.add(model);
  model.add(hips);
  hips.add(upper);
  upper.add(lower);
  lower.add(foot);
  hips.position.y=.77;
  upper.position.x=.19;
  lower.position.y=foot.position.y=-.43;
  const limb=makeLimb(model,upper,lower,foot,new Vector3(0,0,1));
  const target=new Vector3(.16,.094,.096);
  const axis=new Vector3(1,0,0);
  const update=stage.updateWorldMatrix;
  let calls;
  stage.updateWorldMatrix=function(...args){calls++;return update.apply(this,args);};
  for(let i=0;i<15;i++){
    stage.rotation.set(.01*i,.255*i,.02*i);
    stage.position.set(-6*i,2*i,i);
    model.position.set(5*i,.5,i-3);
    model.scale.setScalar(.73+i*.06);
    hips.rotation.set(.005*i,-.014*i,-.001*i);
    const pitch=.15*Math.cos(i);
    calls=0;
    limb.solve(target.x,target.y,target.z,pitch);
    assert.equal(calls,1);
    const result=model.worldToLocal(foot.getWorldPosition(new Vector3()));
    assert.ok(result.distanceTo(target)<1e-10);
    const relative=model.getWorldQuaternion(new Quaternion()).invert().multiply(foot.getWorldQuaternion(new Quaternion()));
    assert.ok(relative.angleTo(new Quaternion().setFromAxisAngle(axis,pitch))<1e-6);
    limb.solve(target.x,target.y,target.z);
    assert.ok(foot.quaternion.angleTo(new Quaternion())<1e-6);
  }
});
