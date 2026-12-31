import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {animals} from '../src/citizens.js';
import {gardenCat} from '../src/pet-home.js';
import {gardenDisplay,verandaSite} from '../src/cat-routine.js';
import {carerWalk} from '../src/carer-walk.js';
import {createCatExcursion} from '../src/cat-excursion.js';
import {createPetMovement} from '../src/pet-motion.js';
import {ranges,memorialIsland} from '../src/islands.js';

const i=animals.findIndex(a=>a.id===gardenCat);
const cat=Object.freeze({...animals[i],note:'unchanged'});
const sun=new Vector3(.31,.8,.2);
const noon=Date.parse('2026-12-28T12:00:00+08:00');
const {center}=verandaSite();
const hill=ranges.find(r=>r.profile==='hehuan');

test('the shared outing leaves only in clear daylight and returns to the tea-shop route',()=>{
  const saved=structuredClone(cat);
  for(const [now,wet,light,allowed] of [[noon,false,sun,true],[noon,true,sun,false],
    [noon,false,null,false],[noon+9*3600000,false,sun,false]]){
    const move=createPetMovement(cat,i),foot=new Vector3();
    let flight=false,visit=false,home=false,shop=false;
    for(let f=0;f<=180*20;f++){
      move(f/20,null,false,foot,wet,light,false,null,now+50*f);
      const ride=move.care.scenic;
      if(ride){
        flight ||= ride.onboard;
        visit ||= !ride.onboard && foot.x<hill.x+4;
      }else if(visit)home ||= foot.distanceTo(center)<6;
      shop ||= move.activity?.tea && move.activity.pat.touch===1;
    }
    assert.deepEqual([flight,visit,home],[allowed,allowed,allowed]);
    assert.ok(shop);
  }
  assert.deepEqual(cat,saved);
});

test('both follow the same craft and keep to the south arc clear of people, benches and railing',()=>{
  const trip=createCatExcursion(),p=new Vector3(),guide=new Vector3(),last=new Vector3();
  const {away,action,shuttle}=trip;
  let flights=0,wasFlying=false,strokes=0,peak=0,steps=0;
  for(let f=0;f<=action.duration*60;f++){
    last.copy(p);
    trip.sample(f/60,p);
    if(f)assert.ok(last.distanceTo(p)<(trip.onboard||wasFlying?16:1.01)/60);
    if(!wasFlying&&trip.onboard)flights++;
    wasFlying=trip.onboard;
    if(trip.onboard){
      assert.ok(p.distanceTo(shuttle.position)<1.2);
      assert.ok(Math.hypot(p.x-memorialIsland.x,p.z-memorialIsland.z)>35);
      if(p.x<0 && p.x>hill.x+9)assert.ok(p.y>=26.99);
    }else if(p.x<hill.x+4){
      guide.set(away.x,away.y,away.z).add(center);
      const gap=guide.distanceTo(p);
      assert.ok(gap>.57&&gap<.81);
      if(away.motion>0)steps++;
      for(const foot of [guide,p]){
        const x=foot.x-hill.x,z=foot.z-hill.z;
        assert.ok(Math.abs(foot.y-8.37)<1e-6);
        assert.ok(z>6.5 && Math.hypot((x-1.71)/1.58,(z-6.84)/1.39)<.63);
        assert.ok(Math.hypot(x-1.68,z-7.31)>.57);
        assert.ok(Math.min(Math.abs(x-.63),Math.abs(x-2.77))>.37);
      }
      const stroke=action.pat?.stroke??0;
      if(stroke>.95 && peak<=.95){
        strokes++;
        assert.equal(away.pat,action.pat);
        assert.equal(action.pat.touch,1);
        assert.ok(Math.abs(gap-.63)<.01);
      }
      peak=stroke;
    }
  }
  assert.ok(steps>180);
  assert.equal(flights,2);
  assert.equal(strokes,2);
  assert.ok(p.distanceTo(center)<6);
});

test('a paused flight keeps the camera target and its hidden carer in sync, then releases the shuttle',async()=>{
  const move=createPetMovement(cat,i),p=new Vector3(),parent=new Group(),eye=new PerspectiveCamera();
  let ready;
  const loaded=new Promise(resolve=>{ready=resolve;});
  const garden=gardenDisplay(parent,ready);
  let t=0;
  const frame=()=>garden.frame(eye,p,true,t,false,false,move);
  const step=()=>move(t+=.05,null,false,p,false,sun,false,null,noon+t*1000);
  while(t<120&&!(move.care.scenic?.action.elapsed>12))step();
  assert.ok(move.care.scenic?.onboard);
  frame();
  await loaded;
  frame();
  const craft=parent.getObjectByName('ridge-shuttle');
  const actor=parent.getObjectByName('shirt').parent.parent;
  assert.ok(craft.visible&&!actor.visible);
  const pos=p.clone(),pose=carerWalk(t,false,{},move.care);
  t+=30;
  move(t,null,false,p,true,null,true,null,noon+t*1000);
  assert.ok(p.equals(pos)&&craft.position.equals(pos));
  assert.deepEqual(carerWalk(t,true,{},move.care),pose);
  while(t<160 && move.care.scenic?.onboard)step();
  frame();
  const landing=center.clone().add(move.care.away);
  assert.ok(actor.visible&&actor.getWorldPosition(new Vector3()).distanceTo(landing)<.001);
  assert.ok(landing.distanceTo(p)<.81);
  while(t<200 && move.care.scenic)step();
  frame();
  assert.ok(!craft.visible&&actor.visible);
});

test('the map follows the cat during each flight, hiding only the in-transit passenger',async()=>{
  const {createWalkers}=await import('../src/walkers.js');
  const walkers=createWalkers({}),move=walkers.gardenPet,p=new Vector3();
  const target=walkers.targets.find(item=>item.person.id===gardenCat);
  // Advance just the two actors between representative render frames.
  let t=0;
  const step=()=>move(t+=.05,null,false,p,false,sun,false,null,noon+t*1000);
  while(t<120&&!move.care.scenic)step();
  assert.ok(move.care.scenic);
  for(const elapsed of [2,13,31,50,62]){
    while(move.care.scenic && move.activity.elapsed<elapsed)step();
    walkers.update(t,noon+t*1000,false,sun);
    assert.equal(target.hidden,elapsed===13||elapsed===50);
    assert.ok(walkers.lookup(gardenCat).distanceTo(p)<.001);
  }
});
