import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster, Vector3} from 'three';
import {stationAccess, stationFeeder, stationWalkwayClearance, stationWalkwayWidth} from '../src/rail-geometry.js';
import {stations} from '../src/rail-data.js';
import {stationWalkways} from '../src/station-walkways.js';
import {setNightLights} from '../src/night-lighting.js';
import {westTransfer} from '../src/west-bay-transfer.js';

const links = stationWalkways();
links.updateMatrixWorld(true);
const bridge = s => links.getObjectByName('station-walkway-'+s.island);
const down = new Vector3(0,-1,0);
function surface(point,root) {
  const ray = new Raycaster(point.clone().addScaledVector(down,-1.1),down,0,1.25);
  return ray.intersectObject(root)[0]?.point.y;
}

test('only the eight shore stations have boardwalks, with shadows and a single extra lamp batch after dark',()=>{
  assert.equal(links.children.length,8);
  assert.equal(bridge({island:'housing'}),undefined);
  for(const group of links.children){
    const [deck,frame,lamps] = group.children;
    assert.equal(group.children.length,3);
    assert.ok(deck.material.map && deck.material.normalMap && deck.count>20);
    assert.ok(deck.castShadow && frame.castShadow && deck.receiveShadow && frame.receiveShadow);
    assert.ok(group.children.every(mesh=>mesh.isInstancedMesh && mesh.count>0));
    assert.ok(!lamps.visible && lamps.userData.nightLight);
  }
  setNightLights(links,true);
  assert.ok(links.children.every(group=>group.children.every(mesh=>mesh.visible)));
  setNightLights(links,false);
});

test('the inclined station walks keep a clear 1.9-wide route between handrails from shore to platform',()=>{
  assert.equal(stationWalkwayWidth,2.2);
  assert.ok(Math.abs(stationWalkwayClearance-1.9)<1e-8);
  for(const station of stations.filter(s=>s.island!=='housing')){
    const group = bridge(station), {shore,landing} = stationAccess(station);
    const cross = new Vector3(landing.z-shore.z,0,shore.x-landing.x).normalize();
    for (let i=0;i<49;i++) {
      const point = shore.clone().lerp(landing,(i+.05)/49);
      for(const offset of [-.95,-.75,0,.75,.95]) {
        const foot = point.clone().addScaledVector(cross,offset);
        const y = surface(foot,group);
        assert.ok(Math.abs(y-foot.y)<.004,station.name+' at '+foot.toArray()+' deck '+y);
      }
    }
    const mid = shore.clone().lerp(landing,.5);
    for(const s of [-1,1]){
      const y = surface(mid.clone().addScaledVector(cross,s*1.025),group);
      assert.ok(y>mid.y+.56 && y<mid.y+.65,station.name);
    }
  }
});

test('the full width of the West Bay feeder stays flush and clear through the break in the north handrail',()=>{
  const station=stations.find(s=>s.island==='children');
  const {shore,landing}=stationAccess(station);
  const transfer=westTransfer();
  transfer.group.updateMatrixWorld(true);
  for(const offset of [-.72,-.58,-.30,0,.30,.58,.72]){
    const seam=stationFeeder(shore,landing,offset);
    const before=seam.clone().setZ(seam.z-.001);
    const after=seam.clone().setZ(seam.z+.001);
    assert.ok(Math.abs(surface(before,transfer.group)-seam.y)<.003);
    assert.ok(Math.abs(surface(after,bridge(station))-seam.y)<.003);
    assert.ok(Math.abs(surface(seam,bridge(station))-seam.y)<.003);
  }
});
