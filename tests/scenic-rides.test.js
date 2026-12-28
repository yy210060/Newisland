import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {ranges} from '../src/islands.js';
import {terrainSampler} from '../src/terrain.js';
import {buildMountainScenery} from '../src/mountain-scenery.js';
import {photoSession} from '../src/photo-session.js';
import {visitors} from '../src/ridge-visitors.js';
import {activity,prepareActivity} from '../src/scene-activities.js';
import {summitRoad} from '../src/wuling-road.js';

for(const [mode,id,name,lap] of [['forest','tashan','alishan-engine',58],['cable','shamao','wulai-cable-car',48]]){
  test(mode+' follows the real vehicle throughout a full loop, including the stops',()=>{
    const scene=new Scene();
    const island=ranges.find(r=>r.profile===id);
    const {group,ground}=buildMountainScenery({part(){},lamp(){}},island);
    group.position.set(island.x,0,island.z);
    scene.add(group);
    const vehicle=group.getObjectByName(name);
    const move=group.userData.forestTrain??vehicle.userData.move;
    const session=photoSession(scene,{},{[mode]:vehicle});
    session.set(mode,0,0);
    let first,previous;
    for(let i=0;i<=lap*8;i++){
      move(i/8);
      session.aim(i/8,i%2?.54:1.77);
      const eye=session.view.position;
      assert.ok(eye.distanceTo(vehicle.getWorldPosition(new Vector3()))<1.28);
      assert.ok(eye.y>ground(eye.x-island.x,eye.z-island.z)+.2);
      if(previous)assert.ok(previous.distanceTo(eye)<.55);
      previous=eye.clone();
      first??=previous;
      assert.ok(session.focus.clone().project(session.view).length()<1);
      session.paint(()=>assert.ok(!vehicle.visible));
      assert.ok(vehicle.visible);
    }
    assert.ok(previous.distanceTo(first)<.00001);
    session.dispose();
  });
}
test('cyclist stays off the shoulders and puts both feet on opposite pedals',()=>{
  const rider=visitors.find(p=>p.job.action==='cycle'), job=prepareActivity(rider);
  const road=summitRoad().getSpacedPoints(450);
  for(let i=0;i<600;i++){
    const p=activity(rider,job,i/10,false,null,{hour:9});
    const clearance=Math.min(...road.map(a=>Math.hypot(a.x-p.x,a.z-p.z)));
    assert.ok(clearance<.63 && Number.isFinite(p.grade));
    assert.ok(Math.abs(p.pedals[-1].lift+p.pedals[1].lift-.314)<.0001);
  }
  assert.equal(activity(rider,job,3,false,null,{hour:21}).hidden,true);
});

for (const [mode,id,side] of [['sunrise','tashan',1], ['cloudbank','hehuan',-1]]) {
  test(mode+' faces over the ridge, with the cloud sea confined to the mountain view',()=>{
    const island=ranges.find(r=>r.profile===id);
    const ground=terrainSampler(island);
    const session=photoSession(new Scene(),{});
    for (const aspect of [.54,1.77]) for(let angle=-35;angle<=35;angle+=5) {
      session.set(mode,angle,0);
      session.aim(0,aspect,new Vector3(.93*side,.13,.16));
      const eye=session.view.position;
      assert.ok(eye.y>ground(eye.x-island.x,eye.z-island.z)+.2);
      assert.ok((session.focus.x-eye.x)*side>0);
      const target=session.focus.clone().project(session.view);
      assert.ok(Math.abs(target.x)+Math.abs(target.y)<.0001 && Math.abs(target.z)<1);
      assert.equal(session.highland,true);
    }
    session.set('free',0,0);
    assert.equal(session.highland,false);
    session.dispose();
  });
}
