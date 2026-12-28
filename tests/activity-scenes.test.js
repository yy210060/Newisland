import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {makeScenePeople,extras} from '../src/scene-people.js';
import {courtDrill} from '../src/court-drill.js';
import {activity,prepareActivity,scenes,additions} from '../src/scene-activities.js';

test('ball clears the court, meets the rim and is shared with the pupil without teleporting',()=>{
  let prev=courtDrill(0).ball;
  for(let i=1;i<=240*60;i++){
    const {ball}=courtDrill(i/60);
    assert(ball[1]>=1.77);
    assert(Math.hypot(...ball.map((v,j)=>v-prev[j]))<.14,i/60+' seconds');
    prev=ball;
  }
  assert(new Vector3(...courtDrill(11.95).ball).distanceTo(new Vector3(5.38,2.94,4.25))<.001);
  assert.deepEqual(courtDrill(220).ball,[3.22,2.27,3.72]);
});
test('school indoor view shares one clock and excludes the outside coach',()=>{
  const crowd=makeScenePeople();
  const count=(room,t)=>{
    crowd.showDetails({intersectsSphere:()=>true},new Vector3(),true,'learning-island',room);
    crowd.update(t,false);
    return crowd.group.getObjectByName('local-foot-shadows').count;
  };
  assert.equal(count(null,42),7);
  assert.equal(count('school',42),6);
  assert.equal(count('school',221),1);
  assert.equal(count(null,221),7);
});
test('workstations use repeatable poses, leave their anchors behind and freeze for reduced motion',()=>{
  for(const actor of [...extras,...additions]){
    const job=prepareActivity(actor); if(!job)continue;
    const a=activity(actor,job,22,true),b=activity(actor,job,299,true);
    assert.deepEqual(a,b,actor.id);
    let prev;
    for(let i=0;i<960;i++){
      const p=activity(actor,job,i/2,false);
      assert([p.x,p.z,p.motion,p.angle,p.sit].every(Number.isFinite),actor.id);
      if(p.sit>0)assert.equal(p.motion,0,actor.id);
      if(prev && !p.hidden&&!prev.hidden)assert(Math.hypot(p.x-prev.x,p.z-prev.z)<.77,actor.id+' jumps at '+i/2);
      prev=p;
    }
  }
});

test('boarding uses the flight clock, including the terminal cutaway and absence in flight',()=>{
  for(const actor of [...extras,...additions].filter(a=>a.role==='traveller'&&a.island==='airport-island')){
    const pose=t=>activity(actor,prepareActivity(actor),100,false,t);
    assert.equal(pose(null).sit,1);
    assert(pose(55).motion>0);
    assert(pose(60).hidden && pose(424.8).hidden);
    assert(!pose(425).hidden);
    assert.equal(pose(440).sit,1);
    assert.equal(activity(actor,prepareActivity(actor),100,true,150).sit,1);
  }
});

test('each shared workstation respects paths and the two partners meet at their own desk',async()=>{
  const {groundById}=await import('../src/islands.js');
  const {walkwayOpen}=await import('../src/routes.js');
  const {terrainSampler}=await import('../src/terrain.js');
  for(const [id,records] of Object.entries(scenes)){
    if(records[0]?.action!=='partner')continue;
    const [a,b]=extras.filter(actor=>actor.island===id);
    const ground=groundById.get(id),height=terrainSampler(ground);
    for(const mark of records){
      const [[x,z],[bx,bz]]=mark.path;
      for(let i=0;i<=30;i++){
        const u=x+(bx-x)*i/30,v=z+(bz-z)*i/30;
        assert(walkwayOpen(ground,u,v,.30),id);
        assert(Math.abs(height(u,v)-height(x,z))<.04,id);
      }
    }
    for(const time of [14,19,27,56,100]){
      const [s,t]=[a,b].map(actor=>activity(actor,prepareActivity(actor),time,false));
      assert.equal(s.work*t.work,1,id);
      assert(Math.abs(Math.hypot(s.x-t.x,s.z-t.z)-.86)<1e-4,id);
      assert(Math.cos(s.angle-t.angle)<-.999,id);
    }
  }
});

test('the operator reacts to the next cabin and the plaza observer to a new post without reading its content',()=>{
  const crowd=makeScenePeople();
  const snapshot=(seconds,still,notice)=> {
    crowd.update(seconds,still,null,{notice,wheel:()=>notice});
    const m=crowd.group.getObjectByName('scene-porcelain');
    return [...m.instanceMatrix.array.slice(0,m.count*16)];
  };
  for(const island of ['leisure-island','plaza']){
    crowd.showDetails({intersectsSphere:()=>true},new Vector3(),true,island);
    assert.notDeepEqual(snapshot(2,false,0),snapshot(2,false,1));
    assert.deepEqual(snapshot(2,true,0),snapshot(2,true,1));
  }
});

test('lookout descends on the steps before reaching sand and returns to the same platform',()=>{
  const actor=extras.find(a=>a.role==='lifeguard');
  const job=prepareActivity(actor),pose=t=>activity(actor,job,actor.departure+t,false);
  assert.equal(pose(0).lift,0);
  assert.equal(pose(9).lift,.506*actor.scale);
  for(let t=0;t<9;t+=.1){
    const a=pose(t),b=pose(-t);
    assert(Math.abs(a.lift-b.lift)<1e-6);
    assert(Math.abs(pose(t+.1).lift-a.lift)<.145);
    if(a.lift>0 && a.lift<.506*actor.scale)assert(a.motion>0);
  }
});

test('terrace figures keep above the hillside, while the signal follows the passing engine',async()=>{
  const {mountainStaff,flagRaised}=await import('../src/mountain-duties.js');
  const {forestLapSeconds,forestRailCurve,forestRailPose}=await import('../src/forest-rail.js');
  assert.equal(mountainStaff.length,4);
  const crowd=makeScenePeople();
  for(const actor of mountainStaff){
    crowd.showDetails({intersectsSphere:()=>true},new Vector3(),true,actor.island);
    crowd.update(35,false);
    const shade=crowd.group.getObjectByName('local-foot-shadows');
    const visitors = additions.filter(p=>p.island===actor.island && !mountainStaff.includes(p) &&
      !activity(p,prepareActivity(p),35,false,null,{hour:12}).hidden);
    assert.equal(shade.count,1+visitors.length);
    assert(Math.abs(shade.instanceMatrix.array[13]-actor.job.y-.009)<.001);
    // At midnight the extra visitors have gone, leaving the original attendant.
    crowd.update(35,false,null,{now:16*3600000,night:true});
    assert.equal(shade.count,1);
  }
  const {ground,x,z}=mountainStaff.find(a=>a.island==='tashan');
  const curve=forestRailCurve(ground),point=new Vector3(),tangent=new Vector3();
  for(let i=0;i<forestLapSeconds*10;i++){
    const time=i/10;
    forestRailPose(curve,time+55.55,0,point,tangent);
    const distance=Math.hypot(x-point.x,z-point.z);
    assert(distance>3);
    if(distance<3.7)assert.equal(flagRaised(time),1);
    if(distance>14)assert.equal(flagRaised(time),0);
  }
});

test('all visible duties share four batches, static motion caches uploads and indoor changes invalidate the cache',()=>{
  const all=[...extras,...additions];
  assert.equal(new Set(all.map(a=>a.id)).size,all.length);
  assert.equal(new Set(all.map(a=>a.island)).size,27);
  const crowd=makeScenePeople(),eye={intersectsSphere:()=>true},origin=new Vector3();
  const meshes=crowd.group.children;
  assert.equal(meshes.length,5);
  const show=(id,room=null)=>crowd.showDetails(eye,origin,true,id,room);
  const versions=()=>meshes.map(mesh=>mesh.instanceMatrix.version);
  for(const id of new Set(all.map(a=>a.island))){
    show(id);
    crowd.update(56,true);
    const first=versions();
    show(id);
    crowd.update(101,true);
    assert.deepEqual(versions(),first);
    crowd.update(101,true,null,{night:true});
    assert.notDeepEqual(versions(),first);
    for(const t of [0,11.8,15,24,51.6,83.5,119,220,239]){
      crowd.update(t,false,t,{night:true,wheel:()=>.34});
      for(const mesh of meshes){
        assert(mesh.count<=mesh.instanceMatrix.count,id);
        assert(mesh.instanceMatrix.array.subarray(0,mesh.count*16).every(Number.isFinite),id);
      }
    }
  }
  for(const room of new Set(additions.map(a=>a.job.room).filter(Boolean))){
    const roster=additions.filter(a=>a.job.room===room);
    show(roster[0].island,room);
    crowd.update(3,true);
    assert.equal(crowd.group.getObjectByName('local-foot-shadows').count,roster.length,room);
  }
});
