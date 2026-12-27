import test from 'node:test';
import assert from 'node:assert/strict';
import {Color, Matrix4, Vector3, Raycaster} from 'three';
import {dutyPose,extras,casts} from '../src/scene-routine.js';
import {makeScenePeople} from '../src/scene-people.js';
import {groundById} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';
import {residentDay} from '../src/travel-schedule.js';
import {walkwayOpen} from '../src/routes.js';
import {pierHeight} from '../src/fishing-pier.js';
import {seaLevel} from '../src/ocean.js';
import {makeTerrain,terrainSampler} from '../src/terrain.js';

test('every inhabited scene has an independent cast, except the memorial',()=>{
  assert.deepEqual(new Set(Object.keys(casts)),new Set([...groundById.keys()].filter(id=>id!==memorialId)));
  assert(extras.some(a=>a.island==='harbor-island' && a.role==='fisher'));
  for(const [id,routes] of Object.entries(casts)) {
    assert(routes.length >= (id==='harbor-island'?1:2),id);
    const group=extras.filter(a=>a.island===id);
    if(routes.length>1)assert(new Set(group.map(a=>a.departure)).size>1,id);
  }
});

test('all legs clear resident footways, remain on solid ground or decking and stay apart at every duty station',()=>{
  for(const [island] of Object.entries(casts)) {
    const ground=groundById.get(island),height=terrainSampler(ground);
    const routes=extras.filter(a=>a.island===island);
    const pier=island==='harbor-island' ? makeTerrain(ground).getObjectByName('harbor-fishing-pier') : null;
    const earlier=[];
    for(const actor of routes){
      const line=[];
      for(const leg of actor.legs.filter(leg=>leg.to>leg.from)){
        assert(leg.length>.1,actor.id);
        const [x,z]=actor.points[leg.from];
        for(let n=0;n<=50;n++){
          const px=x+leg.dx*n/50,pz=z+leg.dz*n/50;
          assert(walkwayOpen(ground,px,pz,.335),actor.id+' entered a footway');
          if(actor.role==='fisher'){
            const ray=new Raycaster(new Vector3(px,5,pz),new Vector3(0,-1,0));
            const hit=ray.intersectObject(pier,true)[0];
            assert(hit && Math.abs(hit.point.y-pierHeight)<.006,'walk must stay on the deck');
          } else assert(height(px,pz)>.3,actor.id+' in water');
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

test('the fisher waits seated, stows the rod before walking and stays fishing in reduced motion',()=>{
  const actor=extras.find(a=>a.role==='fisher');
  assert.equal(actor.period,240);
  let sitting=0,fishing=0,checks=0,tugs=0;
  for(let i=0;i<actor.period*10;i++){
    const pose=dutyPose(actor,actor.departure+i/10),f=pose.fishing;
    if(f.sit>0){
      assert.equal(pose.motion,0);
      assert(Math.hypot(pose.x-actor.x,pose.z-actor.z)<1e-6);
      assert(Math.abs(pose.angle-actor.facing)<1e-6);
    }
    assert(f.cast<=f.hold && f.hold<=f.reach && f.reach<=f.sit);
    if(f.sit===1)sitting++;
    if(f.cast===1)fishing++;
    if(f.tug>.95)tugs++;
    if(f.lift>0){
      assert.equal(f.sit,0);
      assert.equal(pose.motion,0);
      assert.deepEqual([pose.x,pose.z],actor.points.at(-1));
      checks++;
    }
  }
  assert(sitting>=2250 && fishing>=2150 && tugs>0 && checks>0);
  const still=dutyPose(actor,actor.departure+5,true).fishing;
  assert.deepEqual([still.sit,still.cast,still.bob,still.tug],[1,1,0,0]);
});

test('the float is offshore at water level, and comes out of the water during basket checks',()=>{
  const actor=extras.find(a=>a.role==='fisher'),ground=groundById.get(actor.island);
  const crowd=makeScenePeople(),matrix=new Matrix4(),color=new Color();
  crowd.showDetails({intersectsSphere:()=>true},new Vector3(),true,actor.island);
  const balls=crowd.group.getObjectByName('scene-porcelain');
  function floatAt(seconds,still=false){
    crowd.update(actor.departure+seconds,still);
    for(let i=0;i<balls.count;i++){
      balls.getColorAt(i,color);
      if(color.getHex()===0xee4429){
        balls.getMatrixAt(i,matrix);
        return new Vector3().setFromMatrixPosition(matrix);
      }
    }
    assert.fail('missing red float');
  }
  for(const p of [floatAt(60),floatAt(28.52),floatAt(5,true)]){
    assert(p.z>ground.z+6);
    assert(Math.abs(p.y-seaLevel)<.12);
  }
  assert(floatAt(5).y>pierHeight);
  assert(floatAt(60).equals(floatAt(60+actor.period)));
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
