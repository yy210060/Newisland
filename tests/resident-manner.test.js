import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {residents} from '../src/citizens.js';
import {residentAppearance} from '../src/resident-appearance.js';
import {cozyLook} from '../src/cozy-looks.js';
import {buildCozyPerson,disposeCozyPerson,poseCozyPerson} from '../src/cozy-people.js';
import {standingScale} from '../src/walking-animation.js';
import {expression,walkingStyle,seatHeight} from '../src/resident-manner.js';
import {railItinerary} from '../src/routes.js';
import {createWalkers} from '../src/walkers.js';

test('the actual wardrobe blinks and breathes without changing scale or drifting from the seat',async()=>{
  const bytes=await readFile(new URL('../public/art/cozy-wardrobe.glb',import.meta.url));
  const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const point=new Vector3(),person=residents[1],appearance=residentAppearance(person);
  const rig=buildCozyPerson(scene,person,cozyLook(person,appearance.index),appearance);
  const gait={phase:0,angle:0,motion:0,sit:1,seatHeight:seatHeight(null,{action:'read'}),
    gesture:{lift:0,reach:0,yaw:0,pitch:0,lean:0},home:{action:'read',gesture:.5}};
  assert.ok(rig.eyelids.length);
  for(const [time,reduced,blink] of [[.08,false,1],[.50,false,0],[.08,true,0]]){
    expression(gait,time,0,'seat',reduced);
    poseCozyPerson(rig,point,gait,standingScale,appearance.shirt,'seat');
    assert.ok(rig.eyelids.every(eye=>eye.morphTargetInfluences[0]===blink));
    assert.equal(rig.model.scale.x,standingScale*rig.scale);
    assert.equal(rig.chest.position.y===rig.chestY,reduced);
    assert.ok(rig.grip.getWorldPosition(new Vector3()).toArray().every(Number.isFinite));
    assert.ok(Math.abs(rig.hips.getWorldPosition(new Vector3()).y-gait.seatHeight)<.20);
  }
  disposeCozyPerson(rig);
  assert.ok(new Set(residents.map(p=>walkingStyle(p).stride)).size>=3);
});

test('a passenger checks a timetable only during the actual sheltered wait, without motion in reduced mode',()=>{
  const epoch=Date.UTC(2026,11,2);
  const person=residents[0];
  for(let start=0;start<150000;start+=2000){
    const state={...person,phase:'commute-home',from:person.hobby,destination:person.home,
      startsAt:epoch+start,endsAt:epoch+start+200000};
    const trip=railItinerary(state,epoch,0,7);
    if(!trip||trip.board-trip.arrive<2700)continue;
    const walkers=createWalkers({followPoint:()=>new Vector3()});
    walkers.setLife({epoch,travelEpoch:epoch,states:[state]});
    for(const [clock,reduced,visible] of [[trip.arrive+1250,false,true],[trip.arrive+1320,true,false],
      [trip.board-20,false,false],[trip.board+240,false,false]]){
      walkers.update((clock-epoch)/1000,clock,reduced);
      const phone=walkers.group.getObjectByName('commuter-phone');
      assert.equal(!!phone?.visible,visible);
      if(visible)assert.ok(phone.position.distanceTo(walkers.lookup(person.id))<1.5);
    }
    return;
  }
  assert.fail('missing train timetable for a waiting passenger');
});
