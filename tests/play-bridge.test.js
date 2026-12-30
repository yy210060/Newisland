import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Group,Raycaster,Vector3} from 'three';
import {district} from '../src/play/district.js';
import {parkOrigin,parkBridge,parkNormals} from '../src/play/site.js';
import {groundById} from '../src/islands.js';
import {makeLandmarks} from '../src/models.js';
import {makeTerrain} from '../src/terrain.js';
import {promenade,kerbBlocks,buildKerbs} from '../src/promenade.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {westBayBus} from '../src/west-bay-bus.js';
import {westPosition} from '../src/west-bay-position.js';
import {westPeriod} from '../src/west-bay-service.js';
import {roadY} from '../src/west-bay.js';
import {seaLanes} from '../src/offshore.js';
import {marineReaches,windFarm} from '../src/marine-scenery.js';
import {ferryCurve,sailLoop} from '../src/inshore-lanes.js';

const {root}=district(new Group());
root.updateMatrixWorld(true);
const bridge=root.getObjectByName('sports-boardwalk');
const deck=bridge.getObjectByName('sports-boardwalk-deck');
const point=(i,x)=>parkBridge[i].clone().addScaledVector(parkNormals[i],x);

test('the inner edge as well as the centre of each rendered board stays below a 1:12 gradient',()=>{
  const normal=deck.geometry.attributes.normal;
  let faces=0;
  for(let i=0;i<normal.count;i+=3){
    const ny=normal.getY(i);
    if(ny<=.5)continue;
    assert.ok(ny>12/Math.hypot(12,1));
    faces++;
  }
  assert.ok(faces>=(parkBridge.length-1)*2);
});

test('both directions of the boardwalk clear the school street furniture and meet two supported landings',()=>{
  const landmarks=makeLandmarks(()=>{}),school=groundById.get('learning-island');
  const buildings=landmarks.children.find(c=>c.userData.area===school.id);
  const terrain=makeTerrain(school);
  terrain.add(buildKerbs(school,kerbBlocks(school,promenade(school)),'#d6ae86'));
  terrain.updateMatrixWorld(true);buildings.updateMatrixWorld(true);
  const {sample}=createWalkGround([],landmarks,createWalkRailings([landmarks,bridge]));
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.68);
  for(const lane of [-.82,0,.82]){
    let previous=1.7;
    for(let j=0;j<parkBridge.length-1;j++){
      const i=lane<0?parkBridge.length-1-j:j+1;
      const p=point(i-1,lane).lerp(point(i,lane),.5);
      const foot=sample(p.x,p.z,previous);
      assert.ok(foot&&Math.abs(foot.y-p.y)<.017,'walking height at '+i);
      previous=foot.y;
      ray.ray.origin.copy(p).y+=1.58;
      const deckY=ray.intersectObject(deck)[0]?.point.y;
      assert.ok(Math.abs(deckY-foot.y)<.061,'missing board '+i);
      if(i<16){
        const hits=ray.intersectObjects([terrain,buildings],true).filter(h=>h.object.visible&&h.object.material.visible!==false);
        assert.ok(hits.every(h=>h.point.y<deckY+.02),'obstruction at '+p.toArray());
        if(i===1)assert.ok(Math.abs(hits[0].point.y-deckY)<.01);
      }
      if(i===parkBridge.length-1)assert.ok(Math.abs(deckY-parkOrigin.y)<.01);
    }
  }
});

test('both B1 directions fit below the overpass without clipping roof, corners or piers',()=>{
  const {vehicle,update}=westBayBus();
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0),0,3);
  const crossings=new Set();
  for(let i=0;i<westPeriod*10;i++){
    const v=westPosition(i/10);
    if(v.leg!==2||!parkBridge.some(p=>Math.hypot(v.x-p.x,v.z-p.z)<3.5))continue;
    update(v,false,false);vehicle.updateMatrixWorld(true);
    const roof=new Box3().setFromObject(vehicle).max.y;
    for(const x of [-.64,0,.64])for(const z of [-1.72,0,1.72]){
      up.ray.origin.set(x,0,z).applyMatrix4(vehicle.matrixWorld).setY(roadY);
      const hit=up.intersectObject(bridge)[0];
      if(!hit)continue;
      assert.ok(hit.object===deck,'object '+hit.object.name+' at '+i);
      assert.ok(hit.point.y>roof+.25);
      crossings.add(v.toWheel);
    }
  }
  assert.equal(crossings.size,2);
});

test('park and boardwalk avoid the shipping lanes, inshore craft, wind farm and marine reaches',()=>{
  const clearance=({x,z})=>Math.min(
    Math.hypot(Math.max(0,Math.abs(x-parkOrigin.x)-13),Math.max(0,Math.abs(z-parkOrigin.z)-16)),
    ...parkBridge.map(p=>Math.hypot(x-p.x,z-p.z)-1.12));
  for(const lane of seaLanes)assert.ok(clearance({x:parkOrigin.x,z:lane.z})>=10);
  for(const [x,z] of windFarm)assert.ok(clearance({x,z})>6);
  const boat=new Vector3();
  for(let i=0;i<=128;i++){
    const t=i/128;
    sailLoop(t*Math.PI*2,boat);
    assert.ok(clearance(boat)>3&&clearance(ferryCurve.getPointAt(t))>3);
    for(const [[x,z],[u,v]] of marineReaches)assert.ok(clearance({x:x+t*(u-x),z:z+t*(v-z)})>4);
  }
});
