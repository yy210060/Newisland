import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from 'three';
import { makeLandmarks } from '../src/models.js';
import { entranceSensors } from '../src/sliding-doors.js';
import { overseasPosition } from '../src/travel-motion.js';
import { activity } from '../src/scene-activities.js';
import { extras,dutyPose } from '../src/scene-routine.js';
import { venueHours } from '../src/venue-clock.js';
import { makeTackle } from '../src/fishing-tackle.js';

const at = hour=>Date.UTC(2026,11,30)+(hour-8)*3600000;

test('the workshop screens telescope clear of both visits to the door, even after hours',()=>{
  const town = makeLandmarks(()=>{});
  town.updateMatrixWorld(true);
  const step = entranceSensors(town);
  const shop = town.getObjectsByProperty('isGroup',true).find(b=>b.userData.workshopTrack);
  const origin = new Vector3(...shop.userData.workshopTrack).applyMatrix4(shop.matrixWorld);
  const leaves = shop.children.filter(mesh=>mesh.userData.sliding);
  const panel = new Matrix4();
  function shifted(amount) {
    assert.equal(leaves.length,2);
    for(const mesh of leaves)for(const {index,x,slide} of mesh.userData.sliding){
      mesh.getMatrixAt(index,panel);
      assert.ok(Math.abs(panel.elements[12] - x - slide*amount)<1e-5);
    }
  }
  step([],0,true,at(7)); shifted(0);
  step([],0,true,at(12)); shifted(.52*.52*(3-2*.52));
  step([],0,true,at(20)); shifted(0);
  const visitor=new Vector3(), guests=[visitor],time=at(21);
  let entering=0,leaving=0;
  for(let i=196*30;i<249*30;i++){
    const seconds=i/30;
    overseasPosition({tripStart:0,home:'villa'},seconds*1000,{},visitor);
    step(guests,1/30,false,time);
    if(Math.abs(visitor.x-origin.x)<.25 && Math.abs(visitor.z-origin.z+.2)<.34){
      if(seconds<220) entering++;
      else leaving++;
      shifted(1);
    }
  }
  assert.ok(entering>100 && leaving>10);
  step([],1,false,time); shifted(0);
});

test('five pupils leave quietly in order and reach separate meeting points before closing',()=>{
  const pupils=extras.filter(a=>a.island==='learning-island' && a.role==='pupil');
  const sample=(a,t,still=false)=>activity(a,null,t,still,null,{hour:venueHours.school[1]+t/3600});
  const crossed=new Set();
  let before=pupils.map(a=>sample(a,-41));
  assert.ok(before.every(p=>p.sit===1 && p.action==='read'));
  for(let tick=-41*25+1;tick<0;tick++){
    const poses=pupils.map(a=>sample(a,tick/25));
    poses.forEach((p,i)=>{
      const prev=before[i];
      assert.ok(Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)<.044);
      if(!p.inside) crossed.add(i);
      else assert.ok(!crossed.has(i));
      for(const other of poses.slice(i+1))assert.ok(Math.hypot(p.x-other.x,p.z-other.z)>.58);
    });
    before=poses;
  }
  assert.equal(crossed.size,5);
  assert.ok(before.every(p=>p.action==='farewell' && p.work===1));
  assert.ok(pupils.every(a=>sample(a,0).hidden && sample(a,-3,true).action==='read'));
});

test('a bite brings in the float over three crank turns, then lets it drift without reversing the reel',()=>{
  const fisher=extras.find(a=>a.role==='fisher');
  const pose=(t,still=false)=>dutyPose(fisher,fisher.departure+t,still).fishing;
  let float;
  const rig=makeTackle({put:(_,tint,x,y,z)=>{if(tint==='#ee4429')float={x,y,z};},strut(){}});
  const start=pose(28.5),finish=pose(32.8),drift=pose(38.5);
  rig(start,-1.4); const offshore=float;
  rig(finish,-1.4); const inshore=float;
  rig(drift,-1.4);
  assert.ok(inshore.z<offshore.z-.15 && inshore.z<float.z-.15);
  assert.ok(finish.reel>Math.PI*5.99 && finish.reel===drift.reel);
  for(let i=280;i<385;i++)assert.ok(pose(i/10).reel<=pose((i+1)/10).reel);
  assert.equal(pose(32.8,true).retrieve,0);
  for(let t=0;t<240;t+=.25) {
    const f=pose(t);
    if(f.retrieve>0)assert.ok(f.sit===1 && f.hold===1 && f.cast===1);
  }
});
