import test from 'node:test';
import assert from 'node:assert/strict';
import { deckPoint, makeScooterBridge, walkwayPoint } from '../src/scooter-bridge.js';
import { groundById } from '../src/islands.js';
import { places } from '../src/places.js';
import { buildPocketDetails } from '../src/pocket-details.js';
import { districtPlots } from '../src/district-layout.js';
import { satelliteBuilding, satellitesByIsland } from '../src/satellite-buildings.js';
import { residents } from '../src/citizens.js';
import { footPath, usesPromenade, pathDistance, railItinerary } from '../src/routes.js';
import { createWalkers, roadBlocked } from '../src/walkers.js';

test('road and both turning circles clear buildings, kiosks and public squares',()=>{
  for (const id of ['mall-island','housing-services-island']) {
    const island=groundById.get(id);
    const plots=[...places.filter(p=>p.island===id),...buildPocketDetails({part(){}},island)]
      .map(p=>[...p.local,...p.size]);
    plots.push(districtPlots[id]);
    for(let z=-10;z<=38;z+=.02) {
      const x=deckPoint(z).x-island.x;
      for (const [u,v,w,d] of plots) {
        if(Math.abs(z-island.z-v)>d/2) continue;
        assert.ok(Math.abs(x-u)>w/2+.99,id+' at '+z);
      }
    }
  }
});

test('each of the thirteen satellite functions has a distinct three-dimensional profile',()=>{
  const profiles=new Map();
  for(const [id,nodes] of Object.entries(satellitesByIsland)) nodes.forEach(([,type],i)=>{
    const parts=[];
    satelliteBuilding({part:(...args)=>parts.push(args.slice(0,7)),lamp(){}},id,i);
    profiles.set(type,JSON.stringify(parts.filter(([, ,y, , ,h])=>y+h/2>3.54)));
  });
  assert.equal(new Set(profiles.values()).size,13);
});


test('both homes reach all three commercial destinations on a separate, two-way footway',()=>{
  for(const home of ['villa','villa-east']) for(const job of ['market','office','tower']) {
    for(const [from,to,side] of [[home,job,1],[job,home,-1]]) {
      const path = footPath(from,to), cycle = footPath(from,to,false);
      assert.ok(usesPromenade(path) && !usesPromenade(cycle));
      assert.ok(pathDistance(path)<pathDistance(cycle));
      const overSea = path.filter(p=>p.z>5 && p.z<30);
      assert.ok(overSea.length>=48);
      for(const p of overSea) {
        const floor = walkwayPoint(p.z,side*.385);
        assert.ok(Math.abs(p.x-floor.x)<.001 && Math.abs(p.y-floor.y-.05)<.001);
        assert.ok(deckPoint(p.z).x-p.x>1.7);
      }
      assert.equal(railItinerary({from,destination:to,startsAt:0,endsAt:200000},0),null);
    }
  }
});

test('residents really walk the bridge on a dry commute without switching to a bicycle',()=>{
  const walkers=createWalkers({});
  const workers=residents.filter(p=>['market','office','tower'].includes(p.job.at));
  assert.equal(workers.length,14);
  const epoch=Date.UTC(2026,11,22);
  walkers.setLife({epoch,states:workers.map(p=>({...p,phase:'commute-work',from:p.home,
    destination:p.job.at,startsAt:epoch,endsAt:epoch+90000}))});
  const seen=new Set();
  for(let t=10;t<87;t+=3) {
    walkers.update(t,epoch+t*1000);
    for(const p of workers) {
      const pos=walkers.lookup(p.id);
      if(pos.z<6 || pos.z>29) continue;
      seen.add(p.id);
      assert.equal(walkers.mode(p.id),'ground');
      assert.ok(pos.distanceTo(walkwayPoint(pos.z,.385))<.055);
    }
  }
  assert.equal(seen.size,workers.length);
});

import { makeMotorNetwork, motorPath, motorStops, scenicOptions, ridePlan, roads } from '../src/motor-network.js';
import { residentSchedule } from '../src/life-data.js';
import { motorcycles } from '../src/garage.js';

test('every island has a reachable bay and a feasible sightseeing itinerary',()=>{
  const islands=new Set(motorStops.map(stop=>stop.island));
  assert.equal(islands.size,24);
  assert.deepEqual(new Set(residents.flatMap(p=>scenicOptions(p,residentSchedule(p)).map(r=>r.id))),islands);
  for(const a of motorStops) for(const b of motorStops) if(a!==b){
    const path=motorPath(a.id,b.id);
    assert.ok(path[0].equals(a.point) && path.at(-1).equals(b.point));
    for(let i=1;i<path.length;i++) assert.ok(path[i].distanceTo(path[i-1])<1);
  }
  for(const {a,b} of roads.filter(r=>r.existing)){
    for(const [start,end,sign] of [[a,b,-1],[b,a,1]]) {
      for(const p of motorPath(start,end)){
        const center=deckPoint(p.z);
        assert.ok((p.x-center.x)*sign>=0 && Math.abs(p.x-center.x)<.46);
        assert.equal(p.y,center.y);
      }
    }
  }
  assert.equal(ridePlan('villa','market',1),null);
});

test('only resident-owned motorcycles move, with walking before and after the ride',()=>{
  const bridge=makeScooterBridge();
  const names=['速克達','復古檔車','運動檔車'];
  for (const name of names) assert.equal(bridge.group.getObjectByName(name),undefined);
  const epoch=Date.UTC(2026,11,22), walkers=createWalkers({});
  const workers=residents.filter(p=>['market','office','tower'].includes(p.job.at)).slice(0,5);
  const states=workers.map((p,i)=>({...p,from:p.home,destination:p.job.at,phase:'commute-work',
    startsAt:epoch,endsAt:epoch+90000,garage:{selected:motorcycles[i]?.id??'sport',
    owned:i===3?[]:motorcycles.map(m=>m.id),changedAt:i===4?epoch+1:0}}));
  walkers.setLife({epoch,states});
  const seen=new Set();
  for(let t=1;t<=89;t++) {
    walkers.update(t,epoch+t*1000);
    for(const [i,p] of workers.entries()) {
      if(walkers.mode(p.id)!=='motorcycle')continue;
      assert.ok(i<3 && t>7 && t<89);
      const bike=walkers.group.getObjectByName(names[i]);
      assert.equal(bike.userData.person.id,p.id);
      assert.ok(bike.visible && bike.position.equals(walkers.lookup(p.id)));
      assert.ok(bike.children[1].rotation.x>0);
      seen.add(i);
    }
  }
  assert.equal(seen.size,3);
  for(const name of names)assert.equal(walkers.group.getObjectByName(name).visible,false);
});

test('riders give way to walkers and queue without blocking the opposite lane',()=>{
  const p=deckPoint(2.4), forward=deckPoint(1).sub(p).normalize();
  const others=new Map([['neighbor',deckPoint(1)]]);
  const modes=new Map();
  assert.ok(roadBlocked('rider',p,forward,others,modes));
  modes.set('neighbor','motorcycle');
  assert.ok(roadBlocked('rider',p,forward,others,modes));
  others.get('neighbor').x+=.68;
  assert.ok(!roadBlocked('rider',p,forward,others,modes));
});

test('each resident can ride during at least one normal leg without extending the clock',()=>{
  for(const p of residents){
    const {phases,span}=residentSchedule(p);
    const places=[p.home,p.job.at,p.shop??'tower',p.hobby,p.home];
    assert.ok(places.slice(1).some((destination,i)=>{
      const seconds=((phases[2*i+2]?.[0]??span)-phases[2*i+1][0])/1000;
      return ridePlan(places[i],destination,seconds-(i===0||i===3?Math.min(7,seconds*.3):0));
    }),p.id);
  }
});

test('overview keeps a single route trace and zoom restores bridge details',()=>{
  const network=makeMotorNetwork();
  const [trace,details]=network.children;
  assert.ok(trace.isLineSegments && trace.visible && !details.visible);
  assert.ok(trace.material.opacity<.4);
  network.userData.setZoom(2);
  assert.ok(!trace.visible && details.visible);
  network.userData.setZoom(1.8);
  assert.ok(details.visible);
  network.userData.setZoom(1);
  assert.ok(trace.visible && !details.visible);
});
