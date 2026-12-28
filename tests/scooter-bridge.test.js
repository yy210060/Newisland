import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { bridgeHeads, deckPoint, makeScooterBridge, walkwayPoint } from '../src/scooter-bridge.js';
import { groundById } from '../src/islands.js';
import { places } from '../src/places.js';
import { buildPocketDetails } from '../src/pocket-details.js';
import { districtPlots } from '../src/district-layout.js';
import { satelliteBuilding, satellitesByIsland } from '../src/satellite-buildings.js';
import { residents } from '../src/citizens.js';
import { footPath, usesPromenade, pathDistance, railItinerary } from '../src/routes.js';
import { commuterBike } from '../src/trips.js';
import { ridePlan } from '../src/bridge-rides.js';
import { createWalkers, roadBlocked } from '../src/walkers.js';

test('road and both junctions clear buildings, kiosks and public squares',()=>{
  for (const id of ['mall-island','housing-services-island']) {
    const island=groundById.get(id);
    const plots=[...places.filter(p=>p.island===id),...buildPocketDetails({part(){}},island)]
      .map(p=>[...p.local,...p.size]);
    plots.push(districtPlots[id]);
    for(let z=bridgeHeads[0].z-1;z<=bridgeHeads[1].z+1;z+=.02) {
      const x=deckPoint(z).x-island.x;
      for (const [u,v,w,d] of plots) {
        if(Math.abs(z-island.z-v)>d/2) continue;
        assert.ok(Math.abs(x-u)>w/2+.99,id+' at '+z);
      }
    }
  }
});

test('residents yield to people ahead without blocking the opposite lane',()=>{
  const p=deckPoint(2.4),forward=deckPoint(1).sub(p).normalize();
  const others=new Map([['neighbor',deckPoint(1)]]);
  const modes=new Map();
  assert.ok(roadBlocked('rider',p,forward,others,modes));
  modes.set('neighbor','motorcycle');
  assert.ok(roadBlocked('rider',p,forward,others,modes));
  others.get('neighbor').x+=.68;
  assert.ok(!roadBlocked('rider',p,forward,others,modes));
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

test('the same commuters walk, ride and park, with no anonymous bridge vehicles',()=>{
  const epoch=Date.UTC(2026,11,22);
  const workers=residents.filter(p=>['market','office','tower'].includes(p.job.at));
  assert.equal(workers.length,14);
  assert.ok(!makeScooterBridge().group.children.some(c=>c.userData.roll));
  assert.equal(commuterBike({kind:'representative'},false),null);
  assert.equal(ridePlan('villa','hospital',100),null);
  assert.equal(ridePlan('villa','market',5),null);
  for(const wet of [false,true]){
    const walkers=createWalkers({});
    walkers.setRain(wet);
    walkers.setLife({epoch,states:workers.map(p=>({...p,phase:'commute-work',from:p.home,
      destination:p.job.at,startsAt:epoch,endsAt:epoch+90000}))});
    const seen=new Set(),models=new Set();
    for(let t=1;t<=89;t++){
      walkers.update(t,epoch+t*1000);
      for(const p of workers){
        const pos=walkers.lookup(p.id);
        if(pos.z<6||pos.z>29)continue;
        seen.add(p.id);
        const item=commuterBike(p,wet);
        if(item){
          const bike=walkers.group.children.find(c=>c.userData.person===p && c.userData.roll);
          assert.equal(walkers.mode(p.id),'motorcycle');
          assert.ok(bike.visible && bike.position.equals(pos));
          assert.ok(bike.children[1].rotation.x>0);
          assert.ok(pos.distanceTo(deckPoint(pos.z,.46))<.002);
          models.add(item.id);
        }else{
          assert.equal(walkers.mode(p.id),'ground');
          assert.ok(pos.distanceTo(walkwayPoint(pos.z,.385))<.055,JSON.stringify([p.id,t,pos,wet]));
        }
      }
    }
    assert.equal(seen.size,workers.length);
    assert.equal(models.size,wet?0:3);
    assert.ok(!walkers.group.children.some(c=>c.userData.roll&&c.visible));
  }
});

test('both bridge approaches meet the street grade and support the complete riding line',()=>{
  const {group}=makeScooterBridge();
  group.updateMatrixWorld();
  const surfaces=group.children.filter(mesh=>mesh.isMesh && !mesh.isInstancedMesh && !mesh.name.includes('步道'));
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  function check(p) {
    ray.ray.origin.copy(p).y+=.2;
    const hit=ray.intersectObjects(surfaces,false)[0];
    assert.ok(hit && Math.abs(hit.point.y-p.y)<.001,JSON.stringify(p));
  }
  for(const {island,start,end,z,sign} of bridgeHeads){
    const y=deckPoint(z).y;
    assert.ok(y>=1.65 && y-1.65<.005);
    for(let x=start+.2;x<end;x+=.08) check(new Vector3(island.x+x,y,z));
    for(let d=0;d<2;d+=.02) for(const side of [-.97,.97]) check(deckPoint(z+sign*d,side));
  }
  for(const [a,b] of [['villa','tower'],['market','villa-east']]){
    const path=ridePlan(a,b,85).riding;
    for(let i=1;i<path.length;i++)for(let k=0;k<=20;k++)check(path[i-1].clone().lerp(path[i],k/20));
  }
});

import { eligible } from '../src/garage.js';
import { residentSchedule } from '../src/life-data.js';
import { parkingBay } from '../src/scooter-bridge.js';

test('each owner walks back to the same bay after shopping, including a reload and a change of preference',()=>{
  const epoch=Date.UTC(2026,11,22);
  const owners=residents.filter(eligible);
  assert.equal(owners.length,13);
  for(const home of [true,false]){
    const points=owners.map((_,slot)=>parkingBay(home,slot).point);
    for(const [i,p] of points.entries())for(const other of points.slice(i+1))assert.ok(p.distanceTo(other)>.58);
  }
  for(const [slot,p] of owners.entries()){
    const {phases,span}=residentSchedule(p);
    const start=i=>epoch+(phases[i]?.[0]??span);
    const back=p.hobby==='market'?7:5;
    const garage={selected:'classic',owned:['classic','sport'],changedAt:epoch-1};
    const state=(i,from,destination)=>({id:p.id,garage,phase:phases[i][1],from,destination,startsAt:start(i),endsAt:start(i+1)});
    const walkers=createWalkers({});
    const at=(w,phase,ms)=>{
      w.setLife({epoch,states:[phase]});
      w.update(ms/1000,ms);
      return w.group.children.find(v=>v.userData.parkedFor===p.id);
    };
    const out=state(1,p.home,p.job.at);
    const parked=at(walkers,out,start(1)+1000);
    assert.ok(parked.position.equals(parkingBay(true,slot).point));
    at(walkers,out,start(2)-1000);
    assert.ok(parked.visible && parked.position.equals(parkingBay(false,slot).point));
    garage.changes=[{at:start(3),previous:'classic'}];
    garage.changedAt=start(3);
    garage.selected='sport';
    const fresh=createWalkers({});
    const retained=at(fresh,state(4,'tower','tower'),start(4)+1000);
    assert.equal(retained.userData.product,'classic');
    assert.ok(retained.position.equals(parked.position));
    fresh.setRain(true);
    const from=back===7?p.hobby:'tower',to=back===7?p.home:p.hobby;
    const trip=state(back,from,to);
    const plan=ridePlan(from,to,(start(back+1)-start(back))/1000-(back===7?7:0),slot,back===5);
    assert.ok(plan.lead.at(-1).equals(retained.position));
    at(fresh,trip,start(back)+500*(plan.board+plan.park));
    assert.equal(fresh.mode(p.id),'motorcycle');
    assert.equal(retained.visible,false);
    at(fresh,trip,start(back)+1000*(plan.park+.1));
    assert.ok(retained.visible && retained.position.equals(parkingBay(true,slot).point));
  }
});
