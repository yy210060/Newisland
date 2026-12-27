import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {classroom} from '../src/classroom.js';
import {extras} from '../src/scene-routine.js';
import {schoolSeating} from '../src/seat-layout.js';
import {placesById,buildingAccess} from '../src/places.js';
import {groundById} from '../src/islands.js';
import {residents} from '../src/citizens.js';
import {dailyPosition,seatOf} from '../src/daily-activity.js';
import {groundContacts} from '../src/ground-contact.js';
import {terrainSampler} from '../src/terrain.js';
import {scooterReserve} from '../src/scooter-reserve.js';
import {terraces} from '../src/terraces.js';

const school=placesById.get('school'),ground=groundById.get(school.island);
const kids=extras.filter(a=>a.island===school.island&&a.role==='pupil');
const teacher=extras.find(a=>a.island===school.island&&a.role==='teacher');
const deskInfo=schoolSeating(school.size[0]);
const {door}=buildingAccess(school);

test('pupil hips match five desks, separate from the visitor desk and observer chairs',()=>{
  assert.equal(kids.length,5);
  const locations=[];
  for (const actor of kids){
    const pose=classroom(actor,64);
    assert.equal(pose.sit,1);
    const x=pose.x-school.local[0],z=pose.z+.164*actor.scale-school.local[1];
    assert(deskInfo.pupils.some(([sx,sz])=>Math.hypot(x-sx,z-sz)<1e-6));
    assert.equal(pose.y,door[1]);
    assert(Math.abs(pose.seatHeight*actor.scale-.221)<1e-6);
    locations.push(pose);
  }
  locations.push(classroom(teacher,36));
  let seated=0;
  for(const [i,person] of residents.entries())for(const phase of ['hobby','work']){
    if((phase==='hobby'?person.hobby:person.job.at)!==school.id)continue;
    const state={id:person.id,phase,destination:school.id,startsAt:0,endsAt:30000};
    const position=new Vector3();
    dailyPosition(state,15,15000,{},i,position);
    const seat=seatOf(state);
    if(seat){
      assert(!person.usesWheelchair);
      seated++;
    }
    locations.push({x:position.x-ground.x,z:position.z-ground.z});
  }
  assert.equal(seated,3);
  for(const [i,a] of locations.entries())for(const b of locations.slice(i+1)){
    assert(Math.hypot(a.x-b.x,a.z-b.z)>.61);
  }
});

test('teacher, students and coach share a repeatable lesson and recess clock',()=>{
  assert.equal(classroom(teacher,7).action,'board');
  assert.equal(classroom(teacher,108).action,'teach');
  assert.equal(classroom(kids[0],108).action,'hand');
  assert.equal(classroom(kids[4],121).action,'answer');
  assert.equal(classroom(kids[4],121).sit,0);
  assert(kids.every(a=>classroom(a,148).sit===1));
  for(const actor of [...kids,teacher]){
    assert.deepEqual(classroom(actor,343.25),classroom(actor,103.25));
    assert.deepEqual(classroom(actor,218,true),classroom(actor,10,true));
    assert(classroom(actor,218,true).inside);
  }
  for(const t of [217,221,225]){
    const p=classroom(kids[4],t);
    assert.equal(p.action,'catch');
    assert(Math.hypot(p.x-3.22,p.z-3.42)<1e-6);
    assert.equal(p.angle,0);
  }
  assert.equal(classroom(extras.find(a=>a.role==='coach'),10),null);
  assert.equal(classroom(extras.find(a=>a.island==='children'&&a.role==='pupil'),10),null);
});

test('staggered class walks through the door, descends the stairs, clears the lane and court furniture and returns without jumps',()=>{
  const t=terraces.school;
  const height=terrainSampler(ground);
  const lane=scooterReserve(ground.id),[a,b]=lane.line;
  const fixtures=[];
  groundContacts(ground,(x,z,w,d,angle)=>fixtures.push({x,z,w,d,c:Math.cos(angle),s:Math.sin(angle)}));
  let previous=kids.map(actor=>classroom(actor,175));
  let crossings=0;
  for(let frame=1;frame<=85*25;frame++){
    const next=kids.map(actor=>classroom(actor,175+frame/25));
    for(const [i,p] of next.entries()){
      const prev=previous[i];
      assert(Math.hypot(prev.x-p.x,prev.y-p.y,prev.z-p.z)<.044);
      if(prev.inside!==p.inside)crossings++;
      if(Math.abs(p.z-door[2])<.21)assert.equal(p.x,door[0]);
      if(p.z>t.top&&p.z<t.bottom)assert.equal(p.x,t.x);
      if(p.z>t.bottom){
        assert(Math.abs(height(p.x,p.z)-p.y)<.04);
        assert(Math.hypot(Math.max(a[0]-p.x,0,p.x-b[0]),a[1]-p.z)>lane.width/2+lane.buffer+.21);
        for(const f of fixtures){
          const x=p.x-f.x,z=p.z-f.z;
          const dx=Math.max(0,Math.abs(f.c*x-f.s*z)-f.w/2);
          const dz=Math.max(0,Math.abs(f.s*x+f.c*z)-f.d/2);
          assert(Math.hypot(dx,dz)>.29);
        }
      }
      for(const q of next.slice(i+1))assert(Math.hypot(p.x-q.x,p.z-q.z)>.58);
    }
    previous=next;
  }
  assert.equal(crossings,10);
});
