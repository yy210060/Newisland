import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {extras,makeScenePeople} from '../src/scene-people.js';
import {makeCommuters} from '../src/commuters.js';
import {passengers,passengerPosition} from '../src/passengers.js';
import {trainCabin} from '../src/train-cabin.js';
import {residents} from '../src/citizens.js';
import {stations,routeSummary,lap,dwell} from '../src/rail-data.js';
import {walkwayOpen} from '../src/routes.js';
import {groundById} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';
import {shuttleTimes} from '../src/travel-schedule.js';

test('school and local scenes are independent of claims, public routes and memorial',()=>{
  assert.equal(extras.filter(a=>a.island==='learning-island'&&a.role==='pupil').length,5);
  assert.equal(new Set(extras.map(a=>a.id)).size,extras.length);
  for(const actor of extras){
    assert.notEqual(actor.island,memorialId);
    assert(!residents.some(r=>r.id===actor.id));
    assert(walkwayOpen(groundById.get(actor.island),actor.x,actor.z,.335),actor.id);
    for(const other of extras)if(actor!==other && actor.island===other.island)
      assert(Math.hypot(other.x-actor.x,other.z-actor.z)>.78);
  }
  for(const scenery of [makeScenePeople, makeCommuters]){
    const {group}=scenery(()=>{});
    assert.equal(group.userData.sceneryStaff,true);
    group.traverse(obj=>assert(!obj.userData.walker && !obj.userData.person));
  }
});
test('each platform uses its local doors and hides commuters before departure even across the lap boundary',()=>{
  const point=new Vector3();
  for(const station of stations) {
    const pair=passengers.filter(p=>p.station===station);
    assert.equal(pair.length,2);
    assert(pair[0].wait.distanceTo(pair[1].wait)>1.5);
    for(const post of pair){
      for(const base of [station.arrival,station.arrival+lap]){
        assert(passengerPosition(post,base-1,null,point));
        assert(point.equals(post.wait));
        assert(passengerPosition(post,base+.6,null,point,true));
        assert(point.equals(post.wait));
        assert(!passengerPosition(post,base+dwell-.12,null,point));
        assert(!passengerPosition(post,base+5,null,point));
      }
    }
  }
});
test('local bus extras remain off the bus, outside the travel period they are absent',()=>{
  for(const p of passengers.filter(p=>!p.station)){
    const at=p.bus?shuttleTimes.leaveShop:shuttleTimes.board;
    const point=new Vector3();
    assert(!passengerPosition(p,0,null,point));
    assert(passengerPosition(p,0,at-4,point));
    assert(point.equals(p.wait));
    assert(!passengerPosition(p,0,at,point));
  }
});
test('route times include only intermediate dwells and wrap the end of the line',()=>{
  assert.match(routeSummary(stations.at(-1),stations[0]),/13 秒，搭乘 1 站/);
  assert.match(routeSummary(stations[1],stations[1]),/相同/);
  assert.match(routeSummary(stations[2],stations[4]),/43 秒，搭乘 2 站/);
});
test('railcar cutaway contains both removable sides and no resident hit target',()=>{
  const cabin=trainCabin();
  assert.equal(cabin.userData.cutWalls.length,2);
  assert.equal(cabin.userData.cutWalls.reduce((n,w)=>n+w.z,0),0);
  let parts=0;
  cabin.traverse(obj=>{ if(obj.isInstancedMesh)parts+=obj.count; assert(!obj.userData.person); });
  assert(parts>180);
});

test('the longest causeways have the same walking pace as a short pier',()=>{
  for(const post of passengers.filter(p=>p.station)){
    const a=new Vector3(),b=new Vector3();
    const t=post.station.arrival-9+post.slot*2.25;
    assert(passengerPosition(post,t,null,a));
    assert(passengerPosition(post,t+.1,null,b));
    assert(Math.abs(a.distanceTo(b)-.117)<.0001);
  }
});
