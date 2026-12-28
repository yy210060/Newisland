import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { onSharedBike, ridePlan, ridePosition } from '../src/bridge-rides.js';
import { bridgeLiftAt } from '../src/bridges.js';
import { residents } from '../src/citizens.js';
import { eligible } from '../src/garage.js';
import { residentSchedule } from '../src/life-data.js';
import { makeMotorcycle } from '../src/motorcycle.js';
import { groundById } from '../src/islands.js';
import { kerbBlocks, promenade } from '../src/promenade.js';
import { pathDistance } from '../src/routes.js';
import { makeScooterBridge, parkingBay, westExit } from '../src/scooter-bridge.js';
import { overlapsCorridor, streetLayout } from '../src/street-layout.js';
import { usesNaturalSurface } from '../src/city-surfaces.js';
import { createWalkers } from '../src/walkers.js';

const epoch=Date.UTC(2026,11,30);
const riders=residents.filter(eligible);

function commute(p, slot) {
  const {phases,span}=residentSchedule(p);
  const start=i=>epoch+(phases[i]?.[0]??span);
  const transfer=p.hobby!=='market', back=transfer?5:7;
  const duration=i=>(start(i+1)-start(i))/1000;
  const outbound=ridePlan(p.home,p.job.at,duration(1)-7,slot);
  const from=transfer?'tower':p.hobby;
  const to=transfer?p.hobby:p.home;
  const returning=ridePlan(from,to,duration(back)-(transfer?0:7),slot,transfer);
  return {outbound,returning,back,from,to,start,phases};
}

test('all 13 owners have a continuous round trip with time to yield and reach their activity',()=>{
  assert.equal(riders.length,13);
  for(const [slot,p] of riders.entries()) {
    const {outbound,returning,back,start}=commute(p,slot);
    for(const plan of [outbound,returning]){
      assert.ok(plan,p.id);
      assert.ok(pathDistance(plan.lead)/plan.board <= 2.4+1e-8);
      let footTime=plan.seconds-plan.park, footLength=pathDistance(plan.exit);
      for(const section of plan.cycle??[]){
        assert.ok(section.speed<=3.45 && section.start>=0 && section.end<=plan.seconds-plan.park);
        footLength-=section.b-section.a;
        footTime-=section.end-section.start;
      }
      assert.ok(footLength/footTime <= 2.4+1e-8);
      assert.ok(plan.length/(plan.park-plan.board)*(1+plan.recovery) <= 4+1e-8);
      assert.ok(plan.lead.at(-1).equals(plan.riding[0]));
      assert.ok(plan.riding.at(-1).equals(plan.exit[0]));
      const a=new Vector3(), b=new Vector3(), heading=new Vector3();
      for(const t of [plan.board,plan.park]){
        ridePosition(plan,t-.001,a,heading);
        ridePosition(plan,t+.001,b,heading);
        assert.ok(a.distanceTo(b)<=.006401);
      }
    }
    assert.ok(returning.exit[0].equals(parkingBay(true,slot).point));
    assert.ok(start(back)+returning.park*1000<start(back+1));
    if(back===5)assert.ok(start(5)+returning.seconds*1000<=start(7)-8000);
  }
  assert.equal(ridePlan('tower','harbor',5,3,true),null);
});

test('the two long transfers dismount at lifts and arrive on foot, within speed limits',()=>{
  const walkers=createWalkers({});
  let count=0;
  for(const [slot,p] of riders.entries()){
    const {returning:plan,start,from,to}=commute(p,slot);
    if(!plan.cycle)continue;
    count++;
    const garage={owned:['classic'],selected:'classic',changedAt:epoch-1};
    walkers.setLife({epoch,states:[{id:p.id,garage,phase:'commute-hobby',from,
      destination:to,startsAt:start(5),endsAt:start(6)}]});
    const sample=t=>{
      const now=start(5)+1000*(plan.park+t);
      walkers.update((now-epoch)/1000,now);
      return walkers.mode(p.id);
    };
    for(const stage of plan.cycle){
      assert.equal(sample(stage.start-.05),'ground');
      assert.equal(sample((stage.start+stage.end)/2),'bike');
      assert.equal(sample(stage.end+.05),'ground');
    }
    assert.equal(ridePlan(from,to,(start(6)-start(5))/1000,slot,true,true),null);
    const point=new Vector3(),last=plan.exit[0].clone();
    for(let t=plan.park+.01;t<plan.seconds;t+=.01){
      ridePosition(plan,t,point);
      const riding=onSharedBike(plan,t);
      assert.ok(!riding||!bridgeLiftAt(point));
      assert.ok(last.distanceTo(point)<=.01*(riding||onSharedBike(plan,t-.01)?3.45:2.4)+1e-8);
      last.copy(point);
    }
    assert.ok(last.distanceTo(plan.exit.at(-1))<=.0241);
  }
  assert.equal(count,2);
});

test('every bay has a clear aisle to the paved, kerb-free west exit',()=>{
  const island=groundById.get(westExit.island);
  const local=({x,z})=>[x-island.x,z-island.z];
  const plan=promenade(island);
  const parked=riders.map((_,slot)=>{
    const {point,heading}=parkingBay(true,slot);
    const bounds=new Box3();
    for(const type of ['classic','sport','scooter']){
      const bike=makeMotorcycle(type,'#888',undefined,true);
      bike.scale.setScalar(.71);
      bike.position.copy(point);
      bike.rotation.y=heading;
      bounds.expandByObject(bike);
    }
    const [x,z]=local(bounds.min), [u,v]=local(bounds.max);
    return [[x,z],[u,z],[u,v],[x,v]];
  });
  for(const slot of riders.keys()){
    const [bay,aisle,gate]=ridePlan('tower','school',110,slot,true).exit;
    assert.ok(gate.equals(westExit.point));
    assert.equal(aisle.x,bay.x);
    assert.equal(aisle.z,gate.z);
    for(const line of [[bay,aisle],[aisle,gate]]){
      const route={line:line.map(local),width:.64};
      assert.ok(parked.every((p,i)=>i===slot||!overlapsCorridor(p,route)));
    }
  }
  const [gate,ring]=ridePlan('tower','school',110,0,true).exit.slice(2,4);
  const line=[gate,ring].map(local);
  const paving=plan.walks.find(w=>w.lines.some(l=>l[0][0]===line[0][0]&&l[0][1]===line[0][1]));
  assert.ok(paving && paving.width>=1.26);
  assert.deepEqual(paving.lines,[line]);
  assert.ok(streetLayout(island).protectedRoutes.some(r=>r.line===paving.lines[0]&&r.width>=paving.width));
  assert.ok(!kerbBlocks(island,plan).some(p=>overlapsCorridor(p,{line,width:paving.width})));
  for(let i=0;i<=100;i++)assert.ok(!usesNaturalSurface(island,...local(gate.clone().lerp(ring,i/100))));
  const {group}=makeScooterBridge();
  group.updateMatrixWorld();
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.18);
  for(let k=-6;k<=6;k++){
    ray.ray.origin.set(gate.x,gate.y+.2,gate.z+k*.1);
    assert.equal(ray.intersectObject(group,true).length,0);
  }
});

test('walking after parking survives a phase boundary and reload, with no jump into the activity',()=>{
  const walkers=createWalkers({}), reloaded=createWalkers({});
  let extended=0;
  for(const [slot,p] of riders.entries()) {
    const {returning:plan,back,start,from,to,phases}=commute(p,slot);
    if(back!==5) continue;
    const garage={owned:['classic'],selected:'classic',changedAt:epoch-1};
    const state=i=>({id:p.id,garage,phase:phases[i][1],from:i===5?from:to,
      destination:to,startsAt:start(i),endsAt:start(i+1)});
    const sample=(w,i,t)=>{
      w.setLife({epoch,states:[state(i)]});
      w.update((t-epoch)/1000,t);
      return w.lookup(p.id).clone();
    };
    const arrival=start(5)+plan.seconds*1000;
    sample(walkers,5,start(5)+plan.park*1000+50);
    assert.ok(walkers.transferring(p.id));
    const before=sample(walkers,5,start(6)-10);
    const after=sample(walkers,6,start(6)+10);
    assert.ok(before.distanceTo(after)<.049,p.id);
    if(arrival>start(6)){
      extended++;
      const mid=(start(6)+arrival)/2;
      const ongoing=sample(walkers,6,mid);
      assert.ok(ongoing.equals(sample(reloaded,6,mid)));
      assert.equal(reloaded.mode(p.id),'ground');
      assert.ok(reloaded.transferring(p.id));
      const parked=reloaded.group.children.find(c=>c.userData.parkedFor===p.id);
      assert.ok(parked.visible && parked.position.equals(parkingBay(true,slot).point));
      assert.ok(sample(walkers,6,arrival-1).distanceTo(plan.exit.at(-1))<.0025);
    }
    assert.ok(sample(walkers,6,arrival+1).distanceTo(plan.exit.at(-1))<.004);
    assert.equal(walkers.transferring(p.id),false);
    assert.equal(walkers.mode(p.id),null);
  }
  assert.ok(extended>0);
});

test('a queue of riders does not exceed the speed limit when recovering a delay',()=>{
  const walkers=createWalkers({});
  const states=riders.filter(p=>p.hobby!=='market').map(p=>{
    const {phases}=residentSchedule(p);
    return {id:p.id,phase:'commute-hobby',from:'tower',destination:p.hobby,startsAt:epoch,
      endsAt:epoch+phases[6][0]-phases[5][0],garage:{selected:'sport',owned:['sport']}};
  });
  walkers.setLife({epoch,states});
  const last=new Map();
  let waits=0;
  for(let ms=3000;ms<=23500;ms+=200){
    walkers.update(ms/1000,epoch+ms);
    for(const {id} of states){
      const riding=walkers.mode(id)==='motorcycle';
      const point=walkers.lookup(id).clone();
      const prior=last.get(id);
      if(prior){
        const speed=point.distanceTo(prior.point)/.2;
        if(riding && speed<.001)waits++;
        assert.ok(speed<=(riding||prior.riding ? 4 : 2.4)+1e-8,id+' at '+ms);
      }
      last.set(id,{point,riding});
    }
  }
  assert.ok(waits>0);
});
