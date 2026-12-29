import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {residents} from '../src/citizens.js';
import {activity,prepareActivity} from '../src/scene-activities.js';
import {everydayStaff} from '../src/everyday-scenes.js';
import {groundById} from '../src/islands.js';
import {walkwayOpen} from '../src/routes.js';
import {terrainSampler} from '../src/terrain.js';
import {homeActivity} from '../src/resident-home.js';
import {residentSchedule} from '../src/life-data.js';
import {deskReach,turnResident} from '../src/resident-manner.js';
import {platformGesture} from '../src/commuters.js';
import {passengers,passengerPosition} from '../src/passengers.js';
import {gestureHand} from '../src/life-gestures.js';
import {passingSpace} from '../src/foot-traffic.js';
import {createWalkers} from '../src/walkers.js';

test('park, sand and shelter marks clear public paths, freeze and respect the weather',()=>{
  for(const actor of everydayStaff){
    const g=groundById.get(actor.island),height=terrainSampler(g);
    const job=prepareActivity(actor),rain=job.action==='shelter';
    const sample=(t,still=false,wet=rain)=>activity(actor,job,t,still,null,{hour:10,rain:wet});
    assert.equal(Boolean(sample(3).hidden),false);
    assert.ok(sample(3,false,!rain).hidden);
    assert.deepEqual(sample(8,true),sample(44,true));
    assert.equal(actor.island==='beach-island',!!job.barefoot);
    for(let s=0;s<=80;s+=.2){
      const {x,z}=sample(s);
      assert.ok(walkwayOpen(g,x,z,.335),actor.id);
      assert.ok(height(x,z)>1.5,actor.id);
    }
    if(rain){
      assert.ok(sample(0).z>5);
      assert.ok(sample(10).z<2.8);
    }
  }
});

test('both station queues lower phones and turn away from the board before boarding',()=>{
  for(const post of passengers.filter(p=>p.station)){
    const rider={},point=new Vector3();
    let read=false,phone=false;
    for(let i=-90;i<=34;i++){
      const clock=post.station.arrival+i/10;
      platformGesture(rider,post,clock,false);
      const g=rider.gesture;
      if(!g.phone&&!g.pitch)continue;
      assert.ok(passengerPosition(post,clock,null,point));
      assert.ok(point.distanceTo(post.wait)<.001);
      assert.ok(Number.isFinite(gestureHand(g,.15,.36,.07,.68).y));
      read||=g.pitch<-.18;
      phone||=g.phone>.5;
    }
    assert.ok(read&&phone);
    platformGesture(rider,post,post.station.arrival-2,true);
    assert.equal(rider.gesture.phone,0);
  }
});

test('home chores use a furnished desk only after a stop at the shelf',()=>{
  const jobs=new Set();
  for(const person of residents){
    const state={id:person.id,phase:'sleep',startsAt:0,endsAt:residentSchedule(person).phases[1][0]};
    let shelf=false;
    for(let t=0;t<state.endsAt;t+=100){
      const a=homeActivity(state,t);
      if(a.action==='collect')shelf=true;
      if(a.action!=='computer'&&a.action!=='plant')continue;
      assert.ok(shelf);
      assert.equal(a.x,2.21);
      assert.equal(a.z,-1.48);
      const hand=deskReach(a,1);
      assert.ok(hand.y>.5&&hand.y<1.2&&hand.z<.64);
      if(a.action==='plant')assert.ok(['market','village-store','village-garden'].includes(person.job.at));
      jobs.add(a.action);
    }
  }
  assert.equal(jobs.size,2);
});

test('shop accessories attach to the wrist, share a batch, and leave with the shopper',()=>{
  const person=residents[0],walkers=createWalkers({});
  walkers.setLife({epoch:0,states:[{...person,phase:'shop',startsAt:0,endsAt:29000,destination:'tower',product:'飯糰與茶'}]});
  const point=new Vector3();
  for(const [time,count] of [[8,3],[12,0],[22,6]]){
    walkers.update(time,time*1000);
    const mesh=walkers.group.getObjectByName('resident-hand-props');
    assert.equal(mesh.count,count);
    assert.equal(mesh.visible,count>0);
    if(!count)continue;
    point.fromArray(mesh.instanceMatrix.array,12);
    assert.ok(point.distanceTo(walkers.lookup(person.id))<1.7);
  }
});

test('same-direction groups fan out, crossings yield, and a U-turn has bounded angular speed',()=>{
  for(const crossing of [true,false]){
    const traffic=passingSpace([]);
    for(let i=-64;i<=5;i++){
      const p={x:0,z:i*.04,y:1.7};
      const people=crossing?[p,{...p,x:p.z,z:0}]:[p,{...p},{...p}];
      traffic.begin();
      people.forEach((p,j)=>traffic.pass(j,p,i*40));
      if(i===0)for(const a of people)for(const b of people)if(a!==b)
        assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.65);
    }
  }
  const gait={angle:0};
  turnResident(gait,0,0,false);
  for(let i=1;i<=40;i++){
    const last=gait.angle;
    gait.angle=Math.PI;
    turnResident(gait,i/60,.02,false);
    assert.ok(Math.abs(gait.angle-last)<.11);
  }
  assert.ok(Math.abs(gait.angle-Math.PI)<1e-6);
});
