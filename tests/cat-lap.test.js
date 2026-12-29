import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {animals} from '../src/citizens.js';
import {gardenCat} from '../src/pet-home.js';
import {petPosture} from '../src/pet-activities.js';
import {createPetMovement} from '../src/pet-motion.js';
import {carerWalk} from '../src/carer-walk.js';
import {createCarerTrip} from '../src/carer-trips.js';
import {lapDuration,lapStart,sampleLap,seatTop} from '../src/cat-lap.js';
import {gardenDisplay,sampleVeranda,verandaSite} from '../src/cat-routine.js';
import {walkLoop} from '../src/routes.js';

const index=animals.findIndex(a=>a.id===gardenCat),cat=animals[index];
const sun=new Vector3(.3,.87,.2);
const {center}=verandaSite();

test('both bench scenes start and end at the door, with two separate arcs and a stable seated lap',()=>{
  const atDoor=new Vector3(),door={};
  sampleVeranda(lapStart,atDoor,door);
  for(const nap of [false,true]){
    const point=new Vector3(),previous=atDoor.clone(),pose={},action={},gesture={};
    let jumps=0,air=false,asleep=0,eyesClosed=false,peak=0;
    const end=lapDuration(nap);
    for(let i=0;i<=end*60;i++){
      sampleLap(i/60,nap,point,action,pose);
      petPosture(gesture,action,true);
      if(i===0||i===end*60){
        assert.ok(point.distanceTo(atDoor)<1e-6);
        assert.ok(Math.cos(door.turn-action.turn)>.99999);
        assert.ok(!pose.sit && Math.cos(pose.angle)<-.99999);
      }
      if(action.jump>0){
        if(!air)jumps++;
        assert.equal(pose.sit,1);
        assert.ok(action.tuck>0 && pose.motion===0);
        peak=Math.max(peak,point.y);
      }
      assert.ok(point.distanceTo(previous)<(action.jump>0||air?3:1.05)/60);
      previous.copy(point);
      air=action.jump>0;
      if(action.settle===1){
        assert.equal(pose.sit,1);
        assert.ok(Math.abs(point.x-pose.x)<.1 && Math.abs(point.z-pose.z)<.1);
        assert.ok(point.y>seatTop&&point.y<seatTop+.12);
        if(action.dream===1){
          asleep++;
          assert.ok(gesture.sleep===1&&gesture.closed===1&&pose.cradle===1);
        }
        if(action.rub>.92&&gesture.closed===1)eyesClosed=true;
      }
      if(pose.sit<1)assert.ok(point.y<.07);
    }
    assert.equal(jumps,2);
    assert.ok(eyesClosed && peak>.49 && peak<.55);
    assert.ok(nap?asleep>6*60:asleep===0);
  }
});

test('a paused leap freezes both actors and a new companion cannot strand the cat above the bench',()=>{
  const go=createPetMovement(cat,index),p=new Vector3(),owner=walkLoop('soochow')[3];
  let i=0;
  while(i<2400 && !(go.activity?.jump>.85))go(++i/30,null,false,p,false,sun);
  assert.ok(go.activity?.jump>.85);
  const paused=p.clone(),seated=carerWalk(i/30,false,{},go.care);
  i+=600;
  go(i/30,null,false,p,true,sun,true);
  assert.ok(paused.equals(p));
  assert.deepEqual(carerWalk(i/30,true,{},go.care),seated);
  for(let f=0;f<1050;f++){
    const last=p.clone();
    go(++i/30,owner,false,p,false,sun);
    assert.ok(last.distanceTo(p)<3/30);
    if(p.y-center.y>.1 && go.care.lap)assert.equal(go.care.lap.sit,1);
  }
  assert.ok(!go.care.lap&&!go.care.waiting && go.care.distance===null);
  assert.notEqual(go.activity?.name,'veranda');
});

test('the carer travels independently between visits, with no gaps, held jug or click profile',async()=>{
  const go=createPetMovement(cat,index),p=new Vector3(),man=new Vector3(),prev=new Vector3(),pose={};
  const destinations=new Set(),stops=Array.from({length:4},(_,i)=>{
    const trip=createCarerTrip(i);
    return trip.sample(trip.duration/2);
  });
  let rubbed=false,slept=false,alone=false;
  for(let i=0;i<1600*20;i++){
    const t=i/20;
    go(t,null,false,p,false,sun);
    carerWalk(t,false,pose,go.care);
    man.set(pose.x,pose.y,pose.z);
    if(i)assert.ok(man.distanceTo(prev)<.052);
    prev.copy(man);
    rubbed ||= go.activity?.rub>.9;
    slept ||= go.activity?.dream===1;
    if(go.care.away){
      assert.ok(pose.grip===0 && !pose.pour && !pose.pat && !go.care.lap);
      alone ||= pose.sit===1;
      for(const [j,stop] of stops.entries())if(man.distanceTo(stop)<.025)destinations.add(j);
    }
  }
  assert.ok(rubbed && slept && alone);
  assert.equal(destinations.size,4);

  const parent=new Group(),eye=new PerspectiveCamera(),garden=gardenDisplay(parent,()=>{});
  // Look slightly beyond the last stop so the carer is near the camera
  // but the original home anchor is outside the detail radius.
  const away=stops.at(-1),location=center.clone().add(away);
  const target=man.copy(away).setLength(39).add(center),pet={care:{away}};
  assert.ok(target.distanceTo(center)>36&&target.distanceTo(location)<10);
  const frame=()=>garden.frame(eye,target,true,1,false,false,pet,16);
  frame();
  await import('../src/cat-veranda.js');
  await new Promise(resolve=>setImmediate(resolve));
  frame();
  const actor=parent.getObjectByName('shirt')?.parent.parent;
  assert.ok(actor?.parent.visible && actor.getWorldPosition(new Vector3()).distanceTo(location)<.001);
  assert.equal(actor.getObjectByProperty('isSkinnedMesh',true).userData.id,undefined);
});
