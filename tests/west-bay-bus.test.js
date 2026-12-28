import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3, Color, Matrix4, Vector3} from 'three';
import {westBayBus} from '../src/west-bay-bus.js';
import {westPosition} from '../src/west-bay-position.js';
import {calls} from '../src/west-bay-service.js';
import {deckY, halfWidth, roadY, stops} from '../src/west-bay.js';

const close = (actual,expected) => assert.ok(Math.abs(actual-expected)<1e-5,actual+' ≠ '+expected);

test('B1 has a tapered 3.45 × 1.28 body and a small set of clickable batches',()=>{
  const {group,vehicle} = westBayBus();
  let batches = 0;
  group.traverse(o=>{
    assert.equal(o.userData.transport,'west-bus');
    if (o.isMesh) {
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite));
      batches++;
    }
  });
  assert.ok(batches<=9);
  const bounds = new Box3().setFromObject(vehicle,true);
  const size = bounds.getSize(new Vector3());
  close(size.x,1.28);
  close(size.z,3.45);
  close(bounds.min.y,roadY);
  // Check the actual mesh, including protruding trim and light lenses.
  vehicle.traverse(mesh=>{
    if (!mesh.isMesh || !mesh.visible) return;
    const p = mesh.geometry.attributes.position;
    const transform = new Matrix4(), v = new Vector3();
    for (let n=0;n<(mesh.count??1);n++) {
      if (mesh.isInstancedMesh) mesh.getMatrixAt(n,transform);
      for (let i=0;i<p.count;i++) {
        v.fromBufferAttribute(p,i).applyMatrix4(transform);
        assert.ok(Math.abs(v.x)<=.64001-.12*Math.max(0,Math.abs(v.z)-1.2)/.525);
      }
    }
  });
});

test('At all six calls only the kerb-side doors open and the plate reaches the deck flush',()=>{
  const {vehicle,update} = westBayBus();
  const doors = vehicle.getObjectByName('west-bus-doors');
  const plate = vehicle.getObjectByName('west-bus-plate');
  for (const {stop,arrive,leave} of calls) {
    const parked = westPosition(arrive+2);
    update(parked,false,true);
    assert.ok(plate.visible);
    vehicle.updateMatrixWorld();
    const tip = plate.localToWorld(new Vector3(1,deckY-roadY,0));
    close(tip.x,stops[stop].x+(stop===1?0:halfWidth));
    close(tip.z,stops[stop].z+(stop===1?halfWidth:0));
    close(tip.y,deckY);
    for (let i=0;i<4;i++) {
      const m = new Matrix4();
      doors.getMatrixAt(i,m);
      const {x,z} = new Vector3().setFromMatrixPosition(m);
      assert.equal(Math.abs(z)>.7,Math.sign(x)===parked.side);
    }
    update({...westPosition(leave+1),door:1},false,true);
    assert.equal(plate.visible,false);
  }
});

test('B1 switches end lights without rotating and avoids repeated GPU updates',()=>{
  const {group,vehicle,update} = westBayBus();
  const lights = vehicle.getObjectByName('west-bus-lights');
  const doors = vehicle.getObjectByName('west-bus-doors');
  const lamps = group.children.find(o=>o.userData.nightLight);
  const front = new Color(), rear = new Color();
  const {arrive,leave} = calls[1];
  for (const seconds of [arrive+2,leave-2]) {
    const state = westPosition(seconds);
    update(state,true,true);
    assert.ok(lamps.visible);
    lights.getColorAt(state.forward?2:0,front);
    lights.getColorAt(state.forward?0:2,rear);
    assert.ok(front.g>.85 && rear.g<.24);
    close(vehicle.rotation.y,Math.PI/2);
    const versions = [doors.instanceMatrix.version,lights.instanceColor.version];
    update(state,true,false);
    assert.equal(lamps.visible,false);
    assert.deepEqual([doors.instanceMatrix.version,lights.instanceColor.version],versions);
  }
  const plate = vehicle.getObjectByName('west-bus-plate');
  const opening = westPosition(arrive+.33);
  update(opening,false,false);
  assert.ok(plate.scale.x>0 && plate.scale.x<.2);
  update(opening,true,false);
  assert.equal(plate.visible,false);
});

test('Both wings at each outer shelter leave the front apron and 1.45-wide centre aisle free',()=>{
  const {group} = westBayBus();
  const p = group.getObjectByName('west-bus-shelters').geometry.attributes.position;
  const outer = stops.filter(s=>s.island);
  const wings = new Set();
  for (let i=0;i<p.count;i+=3) {
    const stop = outer.find(s=>Math.abs(s.z-p.getZ(i))<2.4);
    assert.ok(stop);
    const side = Math.sign(p.getZ(i)-stop.z);
    wings.add(stop.id+side);
    for (let j=i;j<i+3;j++) {
      const x = p.getX(j)-stop.x, z = (p.getZ(j)-stop.z)*side;
      assert.ok(x>=1.8 && x<=4.2);
      assert.ok(z>=.725 && z<=2.4);
      assert.ok(p.getY(j)>=deckY-1e-5);
    }
  }
  assert.equal(wings.size,6);
});
