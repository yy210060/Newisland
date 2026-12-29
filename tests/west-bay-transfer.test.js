import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { railFrame } from '../src/rail-geometry.js';
import { createTransit } from '../src/transport.js';
import { bayLifts } from '../src/west-bay-transfer.js';
import { westPassengers, westItinerary, westPassengerPosition } from '../src/west-bay-passengers.js';

// Use the installed transfer and the actual adjoining Childhood station ramp.
const { infrastructure, bay } = createTransit(() => {});
const transfer = infrastructure.getObjectByName('west-bay-transfer');
infrastructure.updateMatrixWorld(true);
const plans = westPassengers.filter(p => p.transfer).map(p => westItinerary(p));

function floor(point, object) {
  const ray = new Raycaster(point.clone().add(new Vector3(0, .25, 0)), new Vector3(0, -1, 0), 0, .5);
  const [hit] = ray.intersectObject(object);
  assert.ok(hit, 'missing tread at ' + point.toArray());
  assert.ok(Math.abs(hit.point.y - point.y) < .02, 'tread at ' + hit.point.y + ' vs ' + point.toArray());
  return hit.object;
}

test('B1 passengers stay level with the two moving lift floors throughout both transfers', () => {
  assert.ok(plans.length >= 2);
  for (const plan of plans) {
    const lifts = plan.steps.filter(s => s.type === 'lift');
    assert.equal(lifts.length, 2);
    lifts.forEach((s, i) => {
      const car = transfer.getObjectByName('west-bay-lift-' + i);
      for (let frame = 0; frame < 60; frame++) {
        const time = s.start + (s.end - s.start) * frame / 60;
        bay.update(time, false, false);
        car.updateMatrixWorld(true);
        const pos = new Vector3();
        assert.equal(westPassengerPosition(plan, time, pos), s);
        assert.ok(car.getWorldPosition(new Vector3()).distanceTo(pos) < 1e-6);
        const t = time % 12;
        const f = Math.min(1, Math.max(0, Math.min(t - 3, 12 - t) / 3));
        const y = bayLifts[i].bottom + (4.6 - bayLifts[i].bottom) * f * f * (3 - 2 * f);
        assert.ok(Math.abs(pos.y - y) < 1e-6);
        floor(pos, car);
      }
    });
  }
});

test('wheelchair and walking routes cross the overpass and east landing onto the existing station', () => {
  for (const plan of plans) {
    const touched = new Set();
    for (const s of plan.steps.filter(s => ['crossing', 'platform'].includes(s.type))) {
      const side = new Vector3(s.b.z - s.a.z, 0, s.a.x - s.b.x).normalize();
      const count = Math.ceil(s.a.distanceTo(s.b) / .06);
      for (let i = 0; i < count; i++) {
        const p = new Vector3();
        assert.equal(westPassengerPosition(plan, s.start + (s.end - s.start) * i / count, p), s);
        touched.add(floor(p, s.type === 'crossing' ? transfer : infrastructure).name);
        if (s.type === 'crossing') {
          for (const offset of [-.3, .3]) floor(p.clone().addScaledVector(side, offset), transfer);
        }
      }
    }
    assert.ok(touched.has('west-bay-overpass'));
    assert.ok(touched.has('west-bay-platform-landing'));
  }
});

test('the B1 footbridge clears the full railway corridor below the crossing', () => {
  const deck = transfer.getObjectByName('west-bay-overpass');
  for (const offset of [-.68, 0, .68]) {
    let beneath = 0;
    for (let i = 4400; i <= 4500; i++) {
      const { position, normal } = railFrame(i / 10000);
      const ray = new Raycaster(position.addScaledVector(normal, offset), new Vector3(0, 1, 0));
      const [hit] = ray.intersectObject(transfer);
      if (hit) assert.ok(hit.distance > 3.4, 'rail obstruction at ' + hit.point.toArray());
      if (hit?.object === deck) {
        assert.ok(hit.face.normal.y < -.99);
        assert.ok(Math.abs(hit.point.y - 4.395) < .001);
        beneath++;
      }
    }
    assert.ok(beneath > 20);
  }
});

test('B1 follow mode clears the canopy and never overrides a requested station view', () => {
  const roof = infrastructure.getObjectByName('west-bay-roof');
  assert.ok(roof.visible);
  assert.equal(bay.setFollowing(true), true);
  assert.equal(roof.visible, false);
  assert.equal(bay.setFollowing(true), false);
  bay.setFollowing(false);
  assert.ok(roof.visible);
  bay.setOpen(true);
  bay.setFollowing(true);
  bay.setFollowing(false);
  assert.equal(roof.visible, false);
  bay.setOpen(false);
  assert.ok(roof.visible);
});

test('walkers summon either West Bay car, ride with the doors shut and release it back to the passenger clock',()=>{
  const cars = bayLifts.map((_,i)=>transfer.getObjectByName('west-bay-lift-'+i));
  const feeds = bayLifts.map((_,i)=>transfer.getObjectByName('lift-screens-'+i));
  const closed=i=>Math.abs(feeds[i].instanceMatrix.array[0])**2+
    Math.abs(feeds[i].instanceMatrix.array[2])**2 > .1;
  for(const [i,{x,z,bottom,lowDoor}] of bayLifts.entries()){
    const feet=new Vector3(x,bottom,z);
    bay.update(7,true,false);
    assert.equal(cars[i].position.y,4.6);
    bay.setWalkViewer(feet.clone().add(new Vector3(Math.sin(lowDoor),0,Math.cos(lowDoor))));
    assert.equal(cars[i].position.y,bottom);
    assert.ok(!closed(i));
    bay.setWalkViewer(feet);
    feet.y=(bottom+4.6)/2;
    bay.setWalkViewer(feet);
    assert.equal(cars[i].position.y,feet.y);
    assert.ok(closed(i));
    bay.update(1,false,false);
    assert.equal(cars[i].position.y,feet.y);
    assert.equal(cars[1-i].position.y,bayLifts[1-i].bottom);
    // Reduced motion jumps directly to the destination, even while paused.
    feet.y=4.6;
    bay.setWalkViewer(feet);
    assert.equal(cars[i].position.y,4.6);
    bay.setWalkViewer(feet.clone().add(new Vector3(1.7,0,0)));
    assert.equal(cars[i].position.y,bottom);
    bay.setWalkViewer(feet);
    bay.setWalkViewer(null);
    assert.equal(cars[i].position.y,bottom);
    bay.update(7,false,false);
    assert.equal(cars[i].position.y,4.6);
  }
});
