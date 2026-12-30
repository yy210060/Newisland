import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {freeWalker} from '../src/free-walk.js';
import {walkCrowd} from '../src/walk-crowd.js';

function visitor(scene,lo=-2,hi=2){
  const ground={sample(x){return x>=lo && x<=hi ? {area:'soochow',y:0} : null;}};
  const walker=freeWalker(ground,{reset(){}},{crowd:walkCrowd(scene)});
  walker.arrive({x:0,y:0,z:1,area:'soochow',heading:0});
  walker.held.add('forward');
  return walker;
}
const person=(x,z,radius=.315)=>({person:{id:'resident'},feet:new Vector3(x,0,z),radius});
test('holding forward curves around residents, pets, chairs, bicycles and staff, without turning the camera',()=>{
  for(const radius of [.315,.195,.245,.36,.395,.26]){
    const other=person(0,0,radius);
    const scene=radius===.26?{walkStaff:[{actor:{},feet:other.feet}]}:{walkResidents:[other]};
    for(const reduced of [true,false]){
      const w=visitor(scene);
      for(let step=0;step<82;step++){
        w.step(.033,reduced);
        assert.ok(w.feet.distanceTo(other.feet)>=.305+radius-1e-8);
      }
      assert.equal(w.heading,0);
      assert.ok(w.feet.z< -1);
    }
  }
});
test('blocked direction uses the open shoulder, a full passage stops sprinting even on long frames',()=>{
  const p=person(0,0,.36),scene={walkResidents:[p]};
  const w=visitor(scene,-1,0);
  w.step(2.3);
  assert.ok(w.feet.x<=-.665 && w.feet.z<-.8);
  const closed=visitor(scene,0,0);
  closed.setAvatar({id:'visitor',usesWheelchair:true});
  closed.held.add('fast');
  closed.step(1);
  assert.ok(closed.feet.z>=.72 && closed.feet.z<.78);
  p.feet.x=1;
  closed.step(.8);
  assert.ok(closed.feet.z<-.8);
});
test('moving away from an overlapping arrival remains possible, idle visitors are never pushed',()=>{
  const p=person(0,1.12);
  const w=visitor({walkResidents:[p]});
  w.held.clear();w.step(1);
  assert.equal(w.feet.z,1);
  w.held.add('forward');w.step(.6);
  assert.ok(w.feet.z<.2);
});
test('a matching avatar, an upper floor, hidden riders, private poses and indoor visitors do not collide',()=>{
  const targets=[{...person(0,0),person:{id:'self'}},{...person(0,0),hidden:true},person(0,0,0),person(0,0)];
  targets.at(-1).feet.y=1.7;
  for(const indoors of [true,false]){
    const w=visitor({walkResidents:indoors?[person(0,0)]:targets},0,0);
    w.setAvatar({id:'self'});
    w.insideRoom=indoors;
    w.step(1);
    assert.ok(w.feet.z<-.4);
  }
});

test('passengers block the queue only while they are on the platform',()=>{
  const passenger={feet:new Vector3(),radius:.29};
  const w=visitor({walkPassengers:[passenger]},0,0);
  w.step(1);
  assert.ok(w.feet.z>=.595);
  passenger.feet.y=-10000;
  w.step(1);
  assert.ok(w.feet.z<0);
});

test('a slightly off-centre approach beside a wall still finds the free shoulder at different frame rates',()=>{
  for(const side of [-1,1])for(const rate of [15,60]){
    const p=person(.01*side,0);
    const w=visitor({walkResidents:[p]},side<0?-1:0,side<0?0:1);
    for(let j=0;j<3*rate;j++){
      w.step(1/rate);
      assert.ok(w.feet.distanceTo(p.feet)>=.62);
    }
    assert.ok(w.feet.z< -1);
  }
});
