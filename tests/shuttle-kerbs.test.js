import assert from 'node:assert/strict';
import test from 'node:test';
import { Mesh, Raycaster, Vector3 } from 'three';
import { okinawa } from '../src/islands.js';
import { makeTerrain } from '../src/terrain.js';
import { buildStreetEdges } from '../src/street-edges.js';
import { passengers, passengerPosition } from '../src/passengers.js';
import { shuttleTimes } from '../src/travel-schedule.js';
import { busStops } from '../src/okinawa.js';

test('the queue and the final step to each shuttle door clear the lowered kerb', () => {
  const ground = makeTerrain(okinawa);
  const kerbs = buildStreetEdges(okinawa, ground);
  // Scenic edges are excluded from pointer picking. Test their real triangles.
  kerbs.raycast = Mesh.prototype.raycast;
  ground.updateMatrixWorld(true);
  const point = new Vector3();
  const ray = new Raycaster(new Vector3(), new Vector3(0,-1,0), 0, .65);
  for (const [i, [,, title]] of busStops.entries()) {
    const post = passengers.find(p=>p.bus===i);
    const departure = i ? shuttleTimes.leaveShop : shuttleTimes.board;
    let crossed = false;
    for (let time=departure-4; time<departure; time+=.015) {
      if (!passengerPosition(post, 0, time, point, false)) continue;
      ray.ray.origin.copy(point).y += .2;
      const hit = ray.intersectObject(ground)[0];
      assert.ok(hit, title);
      crossed ||= hit.object === kerbs;
      const clearance = point.y - hit.point.y;
      assert.ok(clearance > -.008 && clearance < .032, title+' clearance '+clearance);
    }
    assert.ok(crossed, title);
  }
});
