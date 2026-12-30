import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {animals,residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import {residentDay,residentOffset} from '../src/travel-schedule.js';
import {meetings,strollCompanion} from '../src/neighbourhood.js';
import {mountainVisits} from '../src/ridge-trips.js';
import {residentGesture} from '../src/life-gestures.js';
import {petPosture} from '../src/pet-activities.js';
import {createPetMovement} from '../src/pet-motion.js';
import {lookUp,petRecognition} from '../src/pet-recognition.js';
import {gardenCat} from '../src/pet-home.js';
import {verandaSite} from '../src/cat-routine.js';
import {carerWalk} from '../src/carer-walk.js';
import {pathDistance,walkLoop,walkPosition} from '../src/routes.js';
import {memorialIsland} from '../src/islands.js';
import {createWalkers} from '../src/walkers.js';

const [host,guest]=residents.slice(3,5);
function booking(mountain){
  const base=Date.parse('2026-12-28T18:00:00+08:00');
  const start=base+((Math.floor(base/residentDay)+(mountain?0:1))%2)*residentDay;
  const epoch=start+residentOffset(3)-residentDay*5;
  const states=new Map([host,guest].map((p,i)=>[p.id,residentPhase(p,i+3,epoch,start)]));
  return {epoch,start,states};
}

test('west neighbours greet each other, catch up and face each other on the same free afternoon',()=>{
  const {states,start,epoch}=booking(false);
  const actors=createWalkers({});
  actors.setLife({epoch,states:[...states.values()]});
  actors.setCompanions([{id:animals[1].id,companion:host.id}]);
  const waved=new Set(),both=new Set(),pet=new Vector3();
  const before=structuredClone(states);
  let sideBySide=0,previous;
  for(let i=24000;i<55000;i+=50){
    const rainy=i>=40000;
    const active=meetings(states,start+i,rainy);
    mountainVisits(active,states,start+i);
    const a=active.get(host.id),b=active.get(guest.id);
    assert.ok(a.stroll&&b.stroll&&!a.excursion&&!b.excursion);
    if(previous)assert.ok(a.point.distanceTo(previous)<.14);
    previous=a.point;
    if(a.location||b.location)continue;
    assert.ok(a.point.distanceTo(b.point)>.85);
    if(Math.abs(a.distance-b.distance)<1e-8&&a.distance<6.17)sideBySide++;
    if(i===39500){
      for(const [one,other] of [[a,b],[b,a]]){
        const dx=other.point.x-one.point.x,dz=other.point.z-one.point.z;
        assert.ok(Math.cos(one.angle-Math.atan2(dx,dz))>.999);
      }
    }
    for(const v of [a,b]){
      const pose=residentGesture({},i*.001,0,null,v,null,false,1);
      if(pose.lift>.55)waved.add(v.partner.id);
      if(pose.nod>.1)both.add(v.partner.id);
      assert.equal(residentGesture({},i*.001,0,null,v,null,true,1).lift,0);
    }
    if(i%500===0){
      actors.setRain(rainy);
      actors.update(i*.001,start+i);
      assert.ok(actors.lookup(host.id).equals(a.point));
      assert.ok(actors.lookup(animals[1].id).equals(strollCompanion(a,pet)));
      assert.ok(pet.distanceTo(a.point)>.66);
    }
  }
  assert.ok(sideBySide>35);
  assert.equal(waved.size,2);
  assert.equal(both.size,2);
  assert.equal(meetings(states,start+55000,false).size,0);
  assert.deepEqual(states,before);
  const trip=booking(true);
  const active=meetings(trip.states,trip.start+33500,false);
  mountainVisits(active,trip.states,trip.start+33500);
  assert.ok(active.get(host.id).excursion&&!active.get(host.id).stroll);
});

test('a dog and cat recognise an approaching companion, slow down on the actual path and leave space',()=>{
  for(const [i,pet] of animals.slice(0,2).entries())for(const fps of [20,60]){
    const loop=walkLoop(pet.island),move=createPetMovement(pet,i);
    const owner=walkPosition(loop,i*.095+3.5/pathDistance(loop));
    const point=new Vector3(),prev=new Vector3();
    let speed=0,looked=false;
    for(let f=0;f<=8*fps;f++){
      prev.copy(point);
      move(f/fps,owner,false,point);
      if(f)speed=Math.max(speed,point.distanceTo(prev)*fps);
      if(move.friend?.weight>.9){
        const pose=petPosture({},null,!i);
        lookUp(pose,move.friend,point,Math.atan2(owner.x-point.x,owner.z-point.z),f/fps,!i);
        assert.ok(pose.nod<-.19&&pose.upright>.24);
        looked=true;
      }
      assert.ok(point.distanceTo(owner)>.62);
    }
    assert.ok(looked && speed>(i?1.27:.92) && speed<(i?1.41:.99));
    assert.ok(point.distanceTo(owner)<.7&&!move.friend);
  }
});

test('only a returning passer on the same street draws a response and leaving cancels it',()=>{
  const feet=new Vector3(0,1.7,1.6),point=new Vector3(0,1.7,0),ahead=new Vector3(0,1.7,1);
  const passer={person:guest,feet};
  for(const mode of ['normal','memorial','stairs','behind']){
    const notice=petRecognition();
    const offset=mode==='memorial'?new Vector3(memorialIsland.x,0,memorialIsland.z):new Vector3();
    const p=point.clone().add(offset),a=ahead.clone().add(offset);
    feet.copy(p).add(new Vector3(0,mode==='stairs'?.3:0,mode==='behind'?-1.6:1.6));
    assert.equal(notice(0,p,a,[passer],null),undefined);
    assert.equal(notice(1,p,a,[passer],null),undefined);
    assert.equal(!!notice(17,p,a,[passer],null),mode==='normal');
    assert.equal(notice(17.2,p,a,[],null),undefined);
  }
});

test('garden cat watches the returning carer through the open water window, then lowers her head to drink',()=>{
  const index=animals.findIndex(p=>p.id===gardenCat),move=createPetMovement(animals[index],index);
  const center=verandaSite().center,point=new Vector3();
  let watching=false,sip=false;
  for(let i=0;i<15*30;i++){
    const time=i/30;
    move(time,null,false,point);
    const a=move.activity;
    if(!a)continue;
    const gesture=petPosture({},a,true);
    if(a.watch>.99){
      const guide=carerWalk(time,false,{},move.care);
      assert.ok(guide.motion>0 && guide.z< -1.25);
      const bearing=Math.atan2(guide.x+center.x-point.x,guide.z+center.z-point.z);
      assert.ok(Math.cos(a.turn+gesture.turn-bearing)>.999);
      assert.ok(gesture.nod<-.2 && !a.drink);
      watching=true;
    }
    if(watching && a.drink>.95 && !a.watch && gesture.nod>.38)sip=true;
  }
  assert.ok(watching&&sip);
});
