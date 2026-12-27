import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3, Raycaster} from 'three';
import {dutyPose,extras,casts} from '../src/scene-routine.js';
import {makeScenePeople} from '../src/scene-people.js';
import {groundById} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';
import {residentDay} from '../src/travel-schedule.js';
import {walkwayOpen} from '../src/routes.js';
import {terrainSampler} from '../src/terrain.js';

test('every inhabited scene has an independent cast, except the memorial',()=>{
  assert.deepEqual(new Set(Object.keys(casts)),new Set([...groundById.keys()].filter(id=>id!==memorialId)));
  assert(extras.some(a=>a.island==='harbor-island' && a.role==='fisher'));
  for(const [id,routes] of Object.entries(casts)) {
    assert(routes.length >= (id==='harbor-island'?1:2),id);
    const group=extras.filter(a=>a.island===id);
    if(routes.length>1)assert(new Set(group.map(a=>a.departure)).size>1,id);
  }
});

test('all legs clear resident footways, remain on land and stay apart at every duty station',()=>{
  for(const [island] of Object.entries(casts)) {
    const ground=groundById.get(island),height=terrainSampler(ground);
    const routes=extras.filter(a=>a.island===island);
    const earlier=[];
    for(const actor of routes){
      const line=[];
      for(const leg of actor.legs.filter(leg=>leg.to>leg.from)){
        assert(leg.length>.1,actor.id);
        const [x,z]=actor.points[leg.from];
        for(let n=0;n<=50;n++){
          const px=x+leg.dx*n/50,pz=z+leg.dz*n/50;
          assert(walkwayOpen(ground,px,pz,.335),actor.id+' entered a footway');
          assert(height(px,pz)>.3,actor.id+' in water');
          for(const [a,b] of earlier)assert((a-px)**2+(b-pz)**2>.73**2,actor.id+' intersects another route');
          line.push([px,pz]);
        }
      }
      earlier.push(...line);
    }
  }
});

test('a full duty cycle walks, works, turns and returns smoothly regardless of sampling rate',()=>{
  for(const actor of extras){
    const {departure,period,points}=actor;
    assert.equal(residentDay%(1000*period),0);
    const origin=dutyPose(actor,departure);
    assert.deepEqual([origin.x,origin.z],points[0]);
    let prev=origin,walking=0,working=0;
    for(let i=1;i<=period*25;i++){
      const pose=dutyPose(actor,departure+i/25);
      assert(Math.hypot(pose.x-prev.x,pose.z-prev.z)<.033,actor.id+' speed');
      const angle=pose.angle-prev.angle;
      assert(Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))<.24,actor.id+' turn');
      if(pose.motion>.8)walking++;
      if(pose.work>.8)working++;
      prev=pose;
    }
    assert(walking>25 && working>25,actor.id);
    assert.deepEqual(origin,prev);
    assert.deepEqual(dutyPose(actor,departure+1),dutyPose(actor,departure+1+residentDay/1000));
    assert.deepEqual(dutyPose(actor,0,true),dutyPose(actor,257.3,true));
  }
});

test('independent figure meshes update with camera culling, never expose a resident hit and freeze for reduced motion',()=>{
  const crowd=makeScenePeople(),eye={intersectsSphere:()=>true},focus=new Vector3();
  const snapshot=()=>crowd.group.children.map(m=>Array.from(m.instanceMatrix.array.subarray(0,16*m.count)));
  assert(crowd.group.userData.sceneryStaff);
  for(const id of Object.keys(casts)){
    crowd.showDetails(eye,focus,true,id);
    crowd.update(7.1,true);
    const a=snapshot();
    assert(a.some(m=>m.length),id);
    assert(a.every(m=>m.every(Number.isFinite)));
    crowd.update(139,true);
    assert.deepEqual(snapshot(),a,id);
    crowd.update(15,false);
    assert.notDeepEqual(snapshot(),a,id);
  }
  const {x,z}=groundById.get('harbor-island');
  const person=extras.find(a=>a.role==='fisher');
  crowd.showDetails(eye,focus,true,person.island);
  for(const t of [person.departure,person.departure+person.period/2]){
    const p=dutyPose(person,t);
    crowd.update(t,false);
    const ray=new Raycaster(new Vector3(x+p.x,20,z+p.z),new Vector3(0,-1,0));
    const hits=ray.intersectObject(crowd.group,true);
    assert(hits.length>0);
    for(const {object} of hits)assert(!object.userData.person && !object.userData.walker && object.parent.userData.sceneryStaff);
  }
  crowd.showDetails(eye,focus,true,memorialId);
  crowd.update(2,false);
  assert(crowd.group.children.every(m=>!m.count));
  crowd.showDetails(eye,focus,false);
  assert.equal(crowd.group.visible,false);
});
