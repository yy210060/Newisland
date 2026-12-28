import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { islandFootways } from '../src/routes.js';
import { bridgeLobbies, bridgePath, makeBridges } from '../src/bridges.js';
import { districtLinks, groundById } from '../src/islands.js';
import { outdoorFootprints, distanceToFootway } from '../src/outdoor-paths.js';
import { stationAccess } from '../src/rail-geometry.js';
import { stations } from '../src/rail-data.js';

test('each bridge lift has a straight clear approach with no lateral pedestrian or station crossings',()=>{
  assert.equal(bridgeLobbies.size,16);
  for (const [id,{base,axis}] of bridgeLobbies) {
    const lines = islandFootways(id);
    const landing = base.clone().addScaledVector(axis,-1.54);
    assert.ok(lines.some(([a,b])=>a.distanceTo(landing)<.001 && b.distanceTo(base)<.001),id);
    const station = stations.find(st=>st.island===id);
    if (station) {
      const {shore,landing:ramp} = stationAccess(station);
      assert.ok(distanceToFootway(base.x,base.z,shore,ramp)>2.4,id);
    }
    const boxes = outdoorFootprints(groundById.get(id));
    for (const [a,b] of lines) for (let step=0;step<=40;step++) {
      const pt=a.clone().lerp(b,step/40);
      const rel=pt.clone().sub(base);
      const lateral=Math.abs(axis.x*rel.z-axis.z*rel.x);
      if (Math.abs(rel.dot(axis))>1.16 || lateral>1.45) continue;
      assert.ok(lateral<.02 && rel.dot(axis)<.01,id);
      assert.ok(!boxes.some(box=>pt.x>box.minX && pt.x<box.maxX && pt.z>box.minZ && pt.z<box.maxZ),id);
    }
  }
});

test('lift cars travel with the rider, gate pairs open only at their stops and return after clearing the deck',()=>{
  const bridges=makeBridges();
  const towers=bridges.group.children.filter(o=>o.name.startsWith('lift:'));
  assert.equal(towers.length,16);
  for(const [i,link] of districtLinks.entries()) for(const end of [0,1]) {
    const root=towers[2*i+end], points=bridgePath(...link);
    if(end) points.reverse();
    const [base,up,far]=points;
    const rise=up.y-base.y, axis=far.clone().sub(up).normalize();
    assert.ok(new Vector3(0,0,1).applyQuaternion(root.quaternion).distanceTo(axis)<1e-6);
    const car=root.getObjectByName('lift-cabin');
    const gates=root.children.filter(o=>o.name==='lift-gate');
    assert.equal(gates.length,4);
    for(const t of [0,.5,1]) {
      bridges.syncLifts([base.clone().lerp(up,t)]);
      assert.ok(Math.abs(car.position.y-rise*t)<1e-5);
      for (const [k,gate] of gates.entries()) assert.equal(gate.scale.x<.15, t===(k<2?0:1));
    }
    bridges.syncLifts([up.clone().addScaledVector(axis,.65)],.04);
    assert.equal(car.position.y,rise);
    bridges.syncLifts([],.04);
    assert.ok(car.position.y<rise && car.position.y>rise-.2);
    bridges.syncLifts([],1);
    assert.equal(car.position.y,0);
  }
});

test('a street viewer can seek to either open gate despite a call or rider on the opposite level',()=>{
  const bridges=makeBridges();
  const towers=bridges.group.children.filter(o=>o.name.startsWith('lift:'));
  for(const [i,link] of districtLinks.entries())for(const end of [0,1]){
    const points=bridgePath(...link);
    if(end)points.reverse();
    const [base,up,far]=points,axis=far.clone().sub(up).normalize(),rise=up.y-base.y;
    const root=towers[2*i+end],car=root.getObjectByName('lift-cabin');
    const gates=root.children.filter(o=>o.name==='lift-gate');
    for(const floor of [1,0]){
      const landing=floor?up:base,opposite=floor?base:up;
      const crowd=[opposite,opposite.clone().lerp(landing,.35)];
      for(const offset of [1.45,.82,.5,.05,0]){
        const viewer=landing.clone().addScaledVector(axis,(floor?1:-1)*offset);
        bridges.syncLifts(crowd,0,viewer);
        assert.ok(Math.abs(car.position.y-floor*rise)<1e-6);
        for(const [i,gate] of gates.entries())assert.equal(gate.scale.x<.15,(i>=2)===Boolean(floor));
      }
      for(const progress of [.83,.08,.6,.5,.99,.03]){
        const viewer=landing.clone().lerp(opposite,progress);
        bridges.syncLifts(crowd,.01,viewer);
        assert.ok(Math.abs(car.position.y+base.y-viewer.y)<1e-6);
      }
    }
    // A distant viewer cannot override a boarding resident.
    bridges.syncLifts([up],0,far);
    assert.ok(Math.abs(car.position.y-rise)<1e-6);
  }
});
