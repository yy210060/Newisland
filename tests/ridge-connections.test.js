import assert from 'node:assert/strict';
import test from 'node:test';
import { Group } from 'three';
import { ranges,memorialIsland } from '../src/islands.js';
import { buildMountainScenery } from '../src/mountain-scenery.js';
import { forestService } from '../src/ridge-rides.js';
import { ridgeBookings,ridgePlanner } from '../src/ridge-timetable.js';
import { mountainVisits } from '../src/ridge-trips.js';
import { scenicShuttle } from '../src/sky-shuttle.js';
import { createWalkers } from '../src/walkers.js';
import { residentDay } from '../src/travel-schedule.js';
import { residentPhase } from '../src/life-data.js';
import { residentObservation } from '../src/resident-observation.js';
import { createJournal } from '../src/resident-journal.js';
import { journalMarkup } from '../src/journal-view.js';
import { makeTranslator } from '../src/translator.js';
import ui from '../src/english-ui.json' with {type:'json'};
import education from '../src/english-education.json' with {type:'json'};

const translate=makeTranslator({...ui,...education});
const base=Date.parse('2026-12-28T00:00:00+08:00'),epoch=base-234987012;
function snapshots(b){
  return new Map([b.host,b.friend].filter(Boolean).map((p,i)=>
    [p.id,residentPhase(p,b.index+i,epoch,b.start,epoch)]));
}
function vehicleScene(){
  const build=site=>buildMountainScenery({part(){},lamp(){}},ranges.find(m=>m.profile===site)).group;
  const train=build('tashan');
  const cable=build('shamao').getObjectByName('wulai-cable-car');
  const coach=train.getObjectByName('alishan-coach');
  return {cable,coach,move(now){
    const t=(now-epoch)/1000;
    cable.userData.move(t);
    train.userData.forestTrain(forestService(t));
  }};
}

test('both scenic services board at rest, follow the rendered car, and leave enough time for a complete return',()=>{
  const vehicles=vehicleScene();
  const ridden=new Set(),walkers=createWalkers({});
  walkers.setRidgeVehicles(vehicles);
  for(let t=base;t<base+86400000 && ridden.size<2;t+=residentDay){
    for(const b of ridgeBookings(epoch,epoch,t)){
      if(!['tashan','shamao'].includes(b.site)||ridden.has(b.site)||b.start<t)continue;
      const states=snapshots(b),id=b.host.id;
      mountainVisits(new Map(),states,b.start,[b],false,epoch,vehicles);
      if(!b.connection)continue;
      walkers.setLife({states:[...states.values()],epoch,travelEpoch:epoch});
      const ground=ranges.find(r=>r.profile===b.site);
      const car=b.site==='tashan'?vehicles.coach:vehicles.cable;
      let first,prior,count=0;
      const log=createJournal();
      for(let now=b.start;now<b.end;now+=250){
        vehicles.move(now);
        const active=new Map();
        mountainVisits(active,states,now,[b],false,epoch,vehicles);
        const m=active.get(id);
        if(m.vehicle){
          first??=car.position.clone();
          count++;
          assert.ok(Math.abs(m.point.x-ground.x-car.position.x)<1e-5);
          assert.ok(Math.abs(m.point.z-ground.z-car.position.z)<1e-5);
          if(count<5)assert.ok(first.distanceTo(car.position)<.0001);
        }
        const follow=m.focus??m.point;
        if(prior && m.arrived)assert.ok(prior.distanceTo(follow)<1);
        prior=follow;
        const e=residentObservation(b.host,states.get(id),now,m.vehicle,m);
        if(e)log.note(id,e,now);
        assert.doesNotMatch(translate(m.label),/\p{Script=Han}/u);
        if((now-b.start)%4000===0){
          walkers.update((now-b.start)*.001,now);
          assert.equal(!!walkers.targets.find(p=>p.person===b.host).hidden,!!m.onboard);
          assert.ok(walkers.lookup(id).distanceTo(m.point)<1e-6);
        }
      }
      assert.ok(count>=4*(b.site==='tashan'?58:48));
      const events=log.read(id);
      assert.equal(events.length,2);
      assert.equal(events[0].kind,'ride');
      assert.equal(events[1].solo,true);
      assert.doesNotMatch(journalMarkup(events,p=>p.id,new Intl.DateTimeFormat('en'),translate),/\p{Script=Han}/u);
      ridden.add(b.site);
    }
  }
  assert.equal(ridden.size,2);
});

test('a sudden rain change at a schedule boundary does not change paths mid-visit',()=>{
  const plan=ridgePlanner();
  let checked=0;
  for(let t=base;t<base+86400000;t+=residentDay){
    const before=plan(epoch,epoch,t-1);
    const a=new Map(),z=new Map();
    for(const b of before.filter(b=>b.end>t)){
      const states=snapshots(b);
      mountainVisits(a,states,t-1,before,false,epoch);
      mountainVisits(z,states,t,plan(epoch,epoch,t),true,epoch);
      const camera=m=>m.focus??m.point;
      assert.ok(camera(a.get(b.host.id)).distanceTo(camera(z.get(b.host.id)))<.1);
      checked++;
    }
  }
  assert.ok(checked>100);
});

test('all scenic routes keep clear of the memorial, yield to bookings and share a bounded shuttle fleet',()=>{
  const fleet=new Group(),show=scenicShuttle(fleet);
  const destinations=new Set(),cards=new Set();
  for(let t=base;t<base+86400000;t+=residentDay){
    const plans=ridgeBookings(epoch,epoch,t);
    const states=new Map(plans.flatMap(b=>[...snapshots(b)]));
    for(let now=t;now<t+residentDay;now+=3000){
      const active=new Map();
      mountainVisits(active,states,now,plans);
      for(const m of active.values()){
        assert.doesNotMatch(translate(m.label),/\p{Script=Han}/u);
        if(m.shuttle)assert.ok(Math.hypot(m.shuttle.position.x-memorialIsland.x,m.shuttle.position.z-memorialIsland.z)>memorialIsland.radius+20);
        if(m.arrived){
          destinations.add(m.excursion);
          cards.add(m.excursion+'/'+m.stop);
        }
      }
      show(active,false);
      assert.equal(fleet.children.filter(c=>c.visible).length,new Set([...active.values()].map(m=>m.shuttle).filter(Boolean)).size);
    }
  }
  assert.equal(destinations.size,4);
  assert.equal(cards.size,12);
  assert.ok(fleet.children.length<=4);
  show(new Map(),true);
  assert.ok(fleet.children.every(c=>!c.visible));
});
