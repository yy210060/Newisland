import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCarerTrip} from '../src/carer-trips.js';
import {verandaBlocks,verandaSite} from '../src/cat-routine.js';
import {yardBlocked} from '../src/cat-yard.js';
import {makeBridges,bridgePath} from '../src/bridges.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {streetTrails} from '../src/street-walk.js';
import {islandFootways} from '../src/routes.js';
import {distanceToFootway} from '../src/outdoor-paths.js';

const {center,entry,bearing}=verandaSite();
const gateZ=entry+.7/Math.tan(bearing);
const trips=Array.from({length:4},(_,i)=>createCarerTrip(i));

test('outings start and end facing away from the bowl and can be sampled out of order',()=>{
  const home={x:.7,y:0,z:-1.25,motion:0,phase:0,angle:Math.PI};
  const out={};
  assert.equal(new Set(trips.map(t=>t.destination)).size,4);
  for(const [i,{sample,duration,destination}] of trips.entries()){
    assert.equal(createCarerTrip(i+4).destination,destination);
    const midway=sample(duration/2);
    for(const t of [duration,0,duration+1,-1]){
      assert.equal(sample(t,out),out);
      assert.deepEqual(out,home);
    }
    assert.deepEqual(sample(duration/2,out),midway);
  }
});

test('the carer walks a public bridge both ways, pausing to look on each neighbouring island',()=>{
  const rail=createWalkRailings([makeBridges().group]);
  const ground=createWalkGround(streetTrails(),null,(x,y,z,area)=>rail(x,y,z)||verandaBlocks(x,y,z,area));
  const dt=1/30;
  for(const {destination,duration,sample} of trips){
    const deck=destination==='disability'?bridgePath(destination,'soochow'):bridgePath('soochow',destination);
    const paths=[...islandFootways('soochow'),...islandFootways(destination),[deck[0],deck[1]],[deck[1],deck[2]]];
    const areas=[];
    let prev=sample(0),out={},paused=0,atBridge=false,crossings=0;
    for(let t=dt;t<duration;t+=dt){
      sample(t,out);
      const x=out.x+center.x,y=out.y+center.y,z=out.z+center.z;
      const groundAt=ground.sample(x,z,y);
      assert.ok(groundAt&&!yardBlocked(out.x,out.z),destination+' blocked at '+t);
      assert.ok(Math.abs(groundAt.y-y)<.051);
      if(areas.at(-1)!==groundAt.area)areas.push(groundAt.area);
      const spur=Math.abs(out.x-.7)<1e-8&&out.z>=gateZ-1e-8&&out.z<=-1.25;
      assert.ok(spur||paths.some(([a,b])=>distanceToFootway(x,z,a,b)<1e-7));
      const middle=Math.hypot(x-deck[1].x,z-deck[1].z)<.2;
      if(middle&&!atBridge)crossings++;
      atBridge=middle;
      const step=Math.hypot(out.x-prev.x,out.y-prev.y,out.z-prev.z);
      const yaw=Math.acos(Math.cos(out.angle-prev.angle));
      assert.ok(step<=1.02*dt&&yaw<3.6*dt);
      assert.ok(out.motion>=0&&out.motion<=1);
      if(out.motion>0&&prev.motion>0){
        const stride=(out.phase-prev.phase)*.74/(2*Math.PI);
        assert.ok(stride>=step-1e-8&&stride<=1.02*dt);
      }
      if(groundAt.area===destination&&out.motion===0&&yaw===0)paused+=dt;
      [prev,out]=[out,prev];
    }
    assert.equal(crossings,2);
    assert.ok(paused>=4);
    assert.deepEqual(areas,['soochow',destination,'soochow']);
  }
});
