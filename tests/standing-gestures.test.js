import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
import {residents} from '../src/citizens.js';
import {residentGesture,gestureHand} from '../src/life-gestures.js';
import {createWalkers} from '../src/walkers.js';

test('Standing residents glance, shift weight and bring the wrist into view without changing their gait',()=>{
  const gait={motion:0,phase:4.6,angle:.4};
  const sample=t=>residentGesture(gait,t,0,null,null,null,false,0,false,40-t);
  const hand=new Vector3(.215,.381,.038);
  let wrist=0,dip=0,look=0,lean=0;
  for(let i=0;i<40*60;i++){
    const seconds=i/60;
    const p=sample(seconds);
    gestureHand(p,.215,.381,.038,.675);
    assert.ok(hand.distanceTo(p)<.025);
    hand.copy(p);
    if(p.watch>.35 && !wrist) wrist=seconds;
    if(p.pitch>.22 && !dip) dip=seconds;
    if(p.watch===1) assert.ok(p.x<.12 && p.y>.56 && p.z>.17);
    look=Math.max(look,Math.abs(p.yaw));
    lean=Math.max(lean,Math.abs(p.lean));
    assert.ok(Math.abs(p.lean)<.065);
  }
  assert.ok(wrist>0 && dip>wrist && dip-wrist<.5);
  assert.ok(look>.35 && lean>.03);
  assert.equal(gait.phase,4.6);
  assert.equal(gait.angle,.4);
  assert.equal(sample(40).watch,0);
});

test('Greeting turns precede the wave. Shopping, rain, walking and conversations pre-empt a wrist check',()=>{
  for(const kind of ['greeting','queue','rain','walk','meal','still']) {
    const gait={motion:0};
    function sample(t,interrupt){
      const active=s=>interrupt && s===kind;
      gait.motion=active('walk')?1:0;
      return residentGesture(gait,t,0,active('greeting')?.18:null,active('meal')?{action:'meal'}:null,
        active('queue')?{phase:'queue',progress:.64}:null,active('rain'),.92,true,active('still')?0:55);
    }
    sample(0);sample(1);
    assert.equal(sample(1.6).watch,1);
    const pose=sample(1.7,true);
    assert.equal(pose.watch,0);
    assert.equal(pose.reach,0);
    if(kind==='greeting'){
      assert.ok(pose.yaw>.4);
      assert.equal(pose.lift,0);
    }
    assert.equal(sample(1.75).watch,0);
  }
});

test('The standing pose reaches the map hand and head. Reduced motion instantly clears it without moving the resident',()=>{
  const epoch=Date.UTC(2026,11,30), actor=residents[1], walkers=createWalkers({});
  walkers.setLife({epoch,states:[{id:actor.id,phase:'work',destination:actor.job.at,startsAt:epoch,endsAt:epoch+97000}]});
  const index=walkers.targets.findIndex(t=>t.person===actor);
  const batch=key=>walkers.group.children.find(m=>m.userData.walker===key&&m.geometry.type==='SphereGeometry');
  const pose=(t,still)=>{
    walkers.update(t,epoch+Math.round(t*1000),still);
    const center=walkers.lookup(actor.id).clone();
    const matrix=new Matrix4();
    batch('people').getMatrixAt(index,matrix);
    const pitch=-new Vector3().setFromMatrixColumn(matrix,2).normalize().y;
    batch('limbs').getMatrixAt(2*index+1,matrix);
    return {center,pitch,wrist:matrix.elements[13]-center.y};
  };
  const base=pose(6,false);
  let held;
  for(let t=6.05;t<12;t+=.05) {
    const current=pose(t,false);
    if(current.pitch>.35) {
      held=current;
      const still=pose(t,true);
      assert.deepEqual(still.center,base.center);
      assert.equal(Math.abs(still.pitch),0);
      assert.ok(still.wrist<held.wrist-.22);
      break;
    }
  }
  assert.ok(held);
  assert.deepEqual(held.center,base.center);
});
