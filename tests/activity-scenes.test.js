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
