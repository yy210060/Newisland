import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {bridgeLobbies, bridgePath, bridgeWidth, makeBridges} from '../src/bridges.js';
import {dailyLinks, districtLinks, groundById, links} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';
import {stations} from '../src/rail-data.js';
import {stationAccess} from '../src/rail-geometry.js';
import {stationWalkways} from '../src/station-walkways.js';
import {terraceArt} from '../src/terrace-art.js';
import {entranceLine, terraces} from '../src/terraces.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {westBayDeck} from '../src/west-bay-deck.js';
import {westTransfer} from '../src/west-bay-transfer.js';
import {gates, halfWidth, peakQueue, stops, waitPocket} from '../src/west-bay.js';

const ramps=Object.values(terraces).map(t=>{
  const {x,z}=groundById.get(t.island);
  const model=terraceArt(t);
  model.position.set(x,0,z);
  return model;
});
const rails=createWalkRailings([makeBridges().group,stationWalkways(),westBayDeck(),westTransfer().group,...ramps]);
const {sample}=createWalkGround([],null,rails);
function clear(p,label) {
  const feet=sample(p.x,p.z,p.y);
  assert.ok(feet && Math.abs(feet.y-p.y)<.025,label+' at '+p.toArray());
}
function across(a,b,offset,label) {
  const normal=new Vector3(b.z-a.z,0,a.x-b.x).normalize();
  for(const side of [-1,0,1])clear(a.clone().lerp(b,.5).addScaledVector(normal,side*offset),label);
}

test('passing room follows the rendered bridge section and stops at the memorial gates',()=>{
  for(const [from,to] of [...links,...dailyLinks]){
    const path=bridgePath(from,to), width=bridgeWidth(from,to);
    assert.equal(bridgeWidth(to,from),width);
    const [a,b]=path.slice(1).map((p,i)=>[path[i],p]).sort(([a,b],[c,d])=>c.distanceTo(d)-a.distanceTo(b))[0];
    if ([from,to].includes(memorialId)) {
      const p=a.clone().lerp(b,.5);
      assert.equal(width,1.35);
      assert.equal(sample(p.x,p.z,p.y),null);
      continue;
    }
    const district=districtLinks.some(([,id])=>id===to);
    assert.equal(width,to==='red-tile-village'?2.60:district?2.40:1.90);
    across(a,b,width/2-.36,from+' to '+to);
  }
  for(const [id,{base,axis}] of bridgeLobbies) {
    across(base,base.clone().addScaledVector(axis,-1.48),.76,id);
  }
});

test('station ramps and flat switchbacks support lateral movement inside the guard rails',()=>{
  for(const station of stations.filter(s=>s.island!=='housing')){
    const {shore,landing,platform}=stationAccess(station);
    across(shore,landing,.77,station.name);
    across(landing,platform,.77,station.name);
  }
  for(const t of Object.values(terraces)){
    const {x,z}=groundById.get(t.island);
    const path=entranceLine(t,true).map(([u,y,v])=>new Vector3(u+x,y,v+z));
    across(path[4],path[5],.45,t.island);
  }
});

test('waiting bays have a step-free route to the aisle without making the bus lane walkable',()=>{
  for(const [i,gate] of gates.entries()){
    for(const seat of i===1?peakQueue:[waitPocket(i)]){
      const aisle=seat.clone().setZ(gate.z);
      for(let j=0;j<=8;j++){
        clear(seat.clone().lerp(aisle,j/8),stops[i].id);
        clear(aisle.clone().lerp(gate,j/8),stops[i].id);
      }
    }
    const {x,z}=stops[i];
    assert.equal(sample(x,z,gate.y),null);
    assert.equal(sample(x+(i===1?0:halfWidth),z+(i===1?halfWidth:0),gate.y),null);
  }
});
