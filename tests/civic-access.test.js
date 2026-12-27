import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, Vector3, Raycaster } from 'three';
import { createWalkers } from '../src/walkers.js';
import { residents } from '../src/citizens.js';
import { cycle, residentPhase } from '../src/life-data.js';
import { createParking } from '../src/parking.js';
import { dailyPosition } from '../src/daily-activity.js';
import { placesById, buildingAccess } from '../src/places.js';
import { civicIslandId, groundById } from '../src/islands.js';
import { fireCourse } from '../src/service-routes.js';
import { serviceStreetWidth } from '../src/street-layout.js';
import { walkwayOpen } from '../src/routes.js';
import { makeCivicSkywalk, makeCivicLift, civicLiftControls } from '../src/skywalk.js';
import { carX, carZ, civicLiftBase, axis, deck, west, east, ground } from '../src/civic-access.js';

const epoch = Date.UTC(2026,11,27);
const island = groundById.get(civicIslandId);
const door = new Vector3(...buildingAccess(placesById.get('fire')).door).add(new Vector3(island.x,0,island.z));
const visitors = residents.filter(p=>p.job.at==='fire' || p.hobby==='fire');

function visits() {
  const parking = createParking(new Group());
  return visitors.map(person=>{
    const i = residents.indexOf(person);
    for (let t=0;t<cycle;t+=1000) {
      const s = residentPhase(person,i,epoch,epoch+t);
      if (s.destination!=='fire' || !['work','hobby'].includes(s.phase)) continue;
      return parking.visit(person,s,epoch,null,false)?.continuation?.activity ?? s;
    }
    assert.fail('No scheduled visit for '+person.id);
  });
}

test('all scheduled volunteers and drill visitors ride the lift, avoiding one another after parking',()=>{
  const states = visits();
  const lift = makeCivicLift(), sync = civicLiftControls(lift);
  const cabin = lift.getObjectByName('civic-lift-car');
  const visited = new Set(), crossed = new Set();
  const point = (s,now) => {
    const p = new Vector3();
    dailyPosition(s,(now-epoch)/1000,now,{},0,p);
    return p;
  };
  for(const s of states){
    assert.ok(point(s,s.startsAt).distanceTo(door)<.001);
    assert.ok(point(s,s.endsAt).distanceTo(door)<.001);
  }
  for(let now=epoch;now<epoch+cycle;now+=30) {
    const riders = states.filter(s=>s.startsAt<=now && now<=s.endsAt);
    const positions = riders.map(s=>point(s,now));
    sync(positions,.03);
    for(const [i,p] of positions.entries()) {
      for(const q of positions.slice(i+1)) assert.ok(p.distanceTo(q)>.77,'resident overlap');
      if(p.y>ground+.001 && p.y<deck-.001){
        assert.ok(Math.abs(p.x-civicLiftBase.x)<.001 && Math.abs(p.z-civicLiftBase.z)<.001);
        assert.ok(Math.abs(p.y-ground-cabin.position.y)<.001);
      }
      if(Math.abs(p.y-deck)<.001 && Math.abs(p.z-island.z-axis)<.001) {
        visited.add(riders[i].id);
        if(p.x<island.x+west-.25) crossed.add(riders[i].id);
      }
    }
  }
  assert.equal(visited.size,visitors.length);
  for (const p of visitors.filter(p=>p.job.at==='fire')) assert.ok(crossed.has(p.id));
});

test('the lift joins the unbroken aisle and keeps clear of footways and the fire lane',()=>{
  const lift=makeCivicLift(), link=makeCivicSkywalk();
  const {min,max}=new Box3().setFromObject(lift);
  assert.ok(walkwayOpen(island,carX,carZ,.92));
  for (const [x,,z] of fireCourse) {
    const dx=Math.max(min.x-x,x-max.x,0), dz=Math.max(min.z-z,z-max.z,0);
    assert.ok(Math.hypot(dx,dz)>serviceStreetWidth/2);
  }
  const sync=civicLiftControls(lift);
  sync([civicLiftBase],0,true);
  lift.updateMatrixWorld(true);
  const through = new Raycaster(new Vector3(),new Vector3(0,0,-1),0,.87);
  for(const x of [-.31,0,.31]) for (const y of [.03,.72,1.57,1.61]) {
    through.ray.origin.set(carX+x,ground+y,carZ+.91);
    assert.equal(through.intersectObject(lift).length,0,'ground gate clearance');
  }
  sync([new Vector3(island.x+carX,deck,island.z+carZ)],0,true);
  lift.updateMatrixWorld(true);
  link.updateMatrixWorld(true);
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.60);
  for(let i=0;i<=60;i++) {
    for (const [x,z] of [[carX,axis+(carZ-axis)*i/60],[west+.01+(east-west-.02)*i/60,axis]]) {
      ray.ray.origin.set(x,deck+1.58,z);
      const hit=ray.intersectObjects([link,lift])[0];
      assert.ok(hit && Math.abs(hit.point.y-deck)<.011, 'unusable surface at '+[x,z]);
    }
  }
});

test('live residents disappear with the connecting structure and return at the same location',()=>{
  const walkers=createWalkers({});
  const s=visits().find(s=>s.phase==='work');
  walkers.setLife({epoch,states:[s]});
  const actor=walkers.targets.find(t=>t.person.id===s.id);
  const update=()=>walkers.update(4.2,s.startsAt+4200);
  update();
  const p=walkers.lookup(s.id).clone();
  assert.ok(!actor.hidden && p.y===deck && p.x>island.x+west && p.x<island.x+east);
  for(const id of ['police','fire']){
    walkers.setCutaway({id,x:island.x,z:island.z,size:[0,0],y:ground});
    update();
    assert.ok(actor.hidden);
    walkers.setCutaway(null);
    update();
    assert.ok(!actor.hidden && walkers.lookup(s.id).distanceTo(p)<.001);
  }
});
