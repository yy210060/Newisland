import assert from 'node:assert/strict';
import test from 'node:test';
import {PerspectiveCamera,Vector3} from 'three';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkCamera} from '../src/walk-camera.js';
import {streetTrails} from '../src/street-walk.js';
import {walkStart,freeWalker,nearbyDoor} from '../src/free-walk.js';
import {bridgePath,housingTransfer} from '../src/bridges.js';

const trails=streetTrails(), terrain=createWalkGround(trails);
const named=id=>trails.find(t=>t.id===id);
const local={id:'road',island:'road',points:[new Vector3(0,1,0),new Vector3(0,1,-5)]};
const flat={
  sample:(x,z)=>({area:'road',y:1}),
  safeSpawn:({x,y,z},area)=>({x,y,z,area}),
  liftAt:()=>null
};
const make=(ground=flat)=>{
  const walker=freeWalker(ground,createWalkCamera());
  walker.select(local);
  return walker;
};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);

test('lateral movement leaves the old path, diagonal and thumbstick speeds stay bounded and turning steers forward',()=>{
  const walker=make();
  walker.held.add('forward');walker.step(1);
  const speed=-walker.feet.z;
  assert.ok(speed>1);
  walker.reset();
  walker.held.add('left');walker.held.add('forward');walker.step(1);
  close(walker.feet.x,walker.feet.z);
  close(Math.hypot(walker.feet.x,walker.feet.z),speed);
  walker.reset();
  walker.setStick(1,0);walker.step(1);close(walker.feet.x,speed);
  walker.reset();
  walker.turn(2*Math.PI+Math.PI/2,0);
  walker.held.add('forward');walker.step(1);
  close(walker.feet.x,speed);close(walker.feet.z,0);
  walker.held.add('fast');walker.step(1);
  assert.ok(walker.feet.x>speed*2);
});

test('fast walking cannot skip a thin wall, jump a ledge or drive animation after contact',()=>{
  const walker=make({...flat,sample:(x,z)=>x>.21&&x<.29?null:{area:'road',y:z<-.73?3:1}});
  let movement;
  walker.setAvatar({update:(_p,_h,d)=>{movement=d;}});
  walker.held.add('fast');walker.setStick(1,1);
  walker.step(1);
  assert.ok(walker.feet.x<=.21&&walker.feet.x>.15);
  assert.ok(walker.feet.z>=-.73&&walker.feet.z<-.65);
  const camera=new PerspectiveCamera(),focus=new Vector3();
  walker.aim(camera,focus,1.5);assert.ok(movement>0);
  walker.step(.1);walker.aim(camera,focus,1.5);close(movement,0);
});

test('all quick starts support first and third person in place with the same heading',()=>{
  const walker=freeWalker(terrain,createWalkCamera());
  const view=new PerspectiveCamera(),focus=new Vector3();
  let visible;
  walker.setAvatar({update:(_p,_h,_d,_f,show)=>{visible=show;}});
  for(const trail of trails){
    walker.select(trail);
    const at=walker.feet.clone(),yaw=walker.heading;
    assert.ok(at.distanceTo(walkStart(trail).point)<.15,trail.id);
    assert.equal(walker.area,trail.island);
    for(const third of [true,false,true]){
      walker.setThird(third);walker.aim(view,focus,.53);
      assert.equal(visible,third);
      assert.deepEqual(walker.feet,at);
      assert.equal(walker.heading,yaw);
      assert.ok(view.position.toArray().every(Number.isFinite));
    }
  }
  walker.select(named('campus'));
  walker.held.add('forward');walker.step(4.5);
  assert.equal(nearbyDoor(walker.feet,walker.area)?.id,'campus');
  walker.select(named('station-housing'));
  const p=housingTransfer.path[2];
  close(walker.heading,Math.atan2(p.x-walker.feet.x,walker.feet.z-p.z));
});

test('lifts ignore steering until arrival and reduced motion reaches the same landing immediately',()=>{
  const [base,high]=bridgePath('housing','housing-services-island');
  const walker=freeWalker(terrain,createWalkCamera());
  walker.select({id:'housing',island:'housing',points:[base,high]});
  assert.ok(walker.takeLift());
  walker.held.add('forward');walker.step(.25);
  assert.ok(walker.ridingLift&&walker.feet.y>base.y&&walker.feet.y<high.y);
  close(walker.feet.x,base.x);close(walker.feet.z,base.z);
  walker.step(4);
  close(walker.feet.distanceTo(high),0);
  walker.held.clear();walker.step(.1,true);
  assert.ok(walker.takeLift());assert.equal(walker.ridingLift,false);
  close(walker.feet.distanceTo(base),0);
});
