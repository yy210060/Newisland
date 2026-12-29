import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group, Vector3} from 'three';
import {attachRails, recordRail} from '../src/rail-footprints.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {terraceBase, terraces} from '../src/terraces.js';
import {terraceArt} from '../src/terrace-art.js';
import {forumPlot, forumTerrace} from '../src/forum-terrace.js';
import {bridgePath, housingTransfer, makeBridges} from '../src/bridges.js';
import {stations} from '../src/rail-data.js';
import {stationAccess, stationFeeder} from '../src/rail-geometry.js';
import {stationWalkways} from '../src/station-walkways.js';
import {northHill} from '../src/north-hill-site.js';
import {northHillBuilding} from '../src/north-hill.js';
import {bayLifts, westTransfer} from '../src/west-bay-transfer.js';

test('inclined runs use actual world transforms, with clearance above and below a crossing',()=>{
  const parent=new Group(), child=new Group();
  parent.position.set(12,2,5);
  parent.rotation.y=Math.PI/2;
  parent.add(child);
  recordRail(child,[0,.5,0],[0,4.5,8]);
  const blocked=createWalkRailings([parent]);
  assert.ok(blocked(12,2,5));
  assert.ok(blocked(16,4,5));
  assert.ok(blocked(20,6,5));
  assert.ok(!blocked(20,2,5));
  assert.ok(!blocked(16,6,5));
  assert.ok(!blocked(12,2,5.35));
  assert.ok(!blocked(20.26,6,5));
});

test('stair rails and ramp dividers stop lateral shortcuts without sealing either lane',()=>{
  for(const t of Object.values(terraces)) {
    const blocked=createWalkRailings([terraceArt(t)]);
    const z=(t.top+t.bottom-.32)/2, y=terraceBase+t.rise/2;
    assert.ok(blocked(t.x-t.width/2+.054,y,z),t.island);
    assert.ok(!blocked(t.x,y,z),t.island);
    const x=(t.first+t.last)/2;
    assert.ok(!blocked(x,y,t.runZ));
    assert.ok(blocked(x,y,t.runZ+t.gap/2));
    assert.ok(!blocked(x,y,t.runZ+t.gap));
    assert.ok(!blocked(t.last+.55,y,t.runZ+t.gap/2));
  }
});

test('the Guandu kerb breaks at the Anju turn and each lift opens toward its own floor',()=>{
  const blocked=createWalkRailings([makeBridges().group]);
  const {joint,axis,path}=housingTransfer;
  const seam=path.at(-2);
  assert.ok(!blocked(...seam.toArray()));
  for (const s of [-1,1]) {
    const kerb=seam.clone().addScaledVector(axis,s*1.15);
    assert.ok(blocked(...kerb.toArray()));
    assert.ok(!blocked(...joint.clone().addScaledVector(axis,s*1.15).toArray()));
  }
  const [low,high]=bridgePath('housing','housing-services-island');
  for (const [level,side] of [[low,-1],[high,1]]) {
    assert.ok(!blocked(...level.clone().addScaledVector(axis,side*.74).toArray()));
    assert.ok(blocked(...level.clone().addScaledVector(axis,-side*.74).toArray()));
    const wall=level.clone().add(new Vector3(axis.z,0,-axis.x).multiplyScalar(.92));
    assert.ok(blocked(...wall.toArray()));
  }
});

test('the West Bay feeder cuts only the north railing and exits the lift on its correct side',()=>{
  const blocked=createWalkRailings([stationWalkways(),westTransfer().group]);
  const {shore,landing}=stationAccess(stations.find(s=>s.island==='children'));
  const seam=stationFeeder(shore,landing);
  assert.ok(!blocked(...seam.toArray()));
  const across=shore.clone().sub(landing).setY(0).normalize();
  for(const sign of [-1,1])assert.ok(blocked(...seam.clone().addScaledVector(across,sign*1.22).toArray()));
  for (const {x,z,bottom,lowDoor,highDoor} of bayLifts) {
    for(const [y,dir] of [[bottom,lowDoor],[4.6,highDoor]]) {
      const point=d=>blocked(x+.965*Math.sin(d),y,z+.965*Math.cos(d));
      assert.ok(!point(dir));
      assert.ok(point(dir+Math.PI));
    }
  }
});

test('the curved North Hill rim leaves the final overlook and its stair opening free',()=>{
  const kit={part(){},lamp(){}};
  const fittings=northHillBuilding(kit);
  const blocked=createWalkRailings([attachRails(fittings,kit)]);
  const {bow,deck,front}=northHill;
  for(let i=0;i<=12;i++) {
    const angle=i*Math.PI/12;
    assert.ok(blocked(bow.x+bow.rx*Math.cos(angle),deck,front+bow.rz*Math.sin(angle)));
  }
  assert.ok(!blocked(-6.72,deck,-11.30));
  assert.ok(!blocked(-8.63,deck,front));
});

test('the curved Ideas Plaza guard follows its ramp and stops short of the entry',()=>{
  const [x,z]=forumPlot.local, blocked=createWalkRailings([forumTerrace()]);
  assert.ok(blocked(x,1.65,z+1.89));
  assert.ok(blocked(x,1.53,z+.934));
  assert.ok(!blocked(x,1.53,z+1.41));
  assert.ok(!blocked(x+1.89,1.65,z-.33));
  assert.ok(!blocked(x,1.41,z));
});
