import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Group, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { cameraShot } from '../src/cinema-camera.js';
import { makeLandmarks } from '../src/models.js';
import { railFrame } from '../src/rail-geometry.js';
import { westPosition } from '../src/west-bay-position.js';
import { westPeriod } from '../src/west-bay-service.js';
import { roadY } from '../src/west-bay.js';
import { memorialIsland, okinawa } from '../src/islands.js';
import { groundHeight, okinawaRunway } from '../src/okinawa.js';
import { northHill } from '../src/north-hill-site.js';

test('North Hill holds the observation point on both phone and desktop and frames the runway', () => {
  const view = new PerspectiveCamera(), focus = new Vector3();
  const runway = new Vector3(okinawa.x + okinawaRunway.x, okinawaRunway.surface, okinawa.z + okinawaRunway.z);
  const eye = new Vector3().fromArray(northHill.eye);
  assert.ok(eye.y > groundHeight(eye.x - okinawa.x, eye.z - okinawa.z));
  for (const aspect of [.5, 1.9]) {
    cameraShot('yanbaru', 0, aspect, null, view, focus);
    assert.deepEqual(focus.toArray(), northHill.target);
    const image = runway.clone().project(view);
    assert.ok(Math.abs(image.x) < 1 && Math.abs(image.y) < 1 && Math.abs(image.z) < 1);
    const right = new Vector3(1, 0, 0).applyQuaternion(view.quaternion);
    for (const yaw of [-35, 0, 35]) {
      cameraShot('yanbaru', 120, aspect, null, view, focus, yaw);
      assert.ok(view.position.equals(eye));
      assert.ok(focus.y < eye.y && focus.z > eye.z);
      if (yaw) assert.ok(yaw * focus.sub(eye).dot(right) > 0);
      else assert.deepEqual(focus.toArray(), northHill.target);
    }
  }
});

test('campus dolly frames the gate while keeping the entrance in view across screen sizes', () => {
  const posts = [];
  const scene = makeLandmarks(undefined, posts), camera = new PerspectiveCamera(), focus = new Vector3();
  scene.updateMatrixWorld(true);
  const area = scene.children.find(g => g.userData.area === 'soochow' && g.isGroup);
  const gate = area.getObjectByName('waishuanghsi-gate');
  assert.equal(gate.userData.exterior, 'campus');
  const bounds = new Box3().setFromObject(gate);
  // Only foreground lamps can obscure the opening. The same ray continues
  // through the building and out to the footpath behind the campus.
  const lamps = posts.filter(p => p.island === 'soochow' && p.z > bounds.max.z)
    .map(p => new Vector3(p.x, p.y + p.height, p.z));
  const ray = new Raycaster(), corner = new Vector3();
  for (const aspect of [.37, .46, .75, 1, 1.8]) {
    for (let i = 0; i < 120; i++) {
      cameraShot('street', i / 2, aspect, null, camera, focus);
      ray.setFromCamera({ x: 0, y: 0 }, camera);
      for (const lamp of lamps) {
        assert.ok(ray.ray.distanceToPoint(lamp) > .32, 'lamp in front of the gate');
      }
      const [hit] = ray.intersectObject(area);
      assert.ok(hit && hit.point.z < 1.8, 'entrance obscured at '+aspect+' frame '+i);
      for (const x of [bounds.min.x,bounds.max.x]) for (const y of [bounds.min.y,bounds.max.y]) {
        corner.set(x,y,bounds.max.z).project(camera);
        assert.ok(Math.max(Math.abs(corner.x),Math.abs(corner.y)) < .98, 'cropped gate at '+aspect+' frame '+i);
      }
    }
  }
});

test('cab sights follow both driving ends of B1 and the complete gradient of the rail loop', () => {
  const vehicle = new Group(), view = new PerspectiveCamera(), focus = new Vector3(), axis = new Vector3();
  for (const mode of ['bus', 'train']) {
    for (let i = 0; i < 1200; i++) {
      if (mode === 'bus') {
        const { x, z, yaw, forward, roll } = westPosition(westPeriod * i / 1200);
        vehicle.position.set(x, roadY, z);
        vehicle.rotation.set(0, yaw, roll, 'YXZ');
        vehicle.userData.forward = forward;
      } else {
        const { position, forward } = railFrame(i / 1200);
        vehicle.position.copy(position);
        vehicle.rotation.set(-Math.asin(forward.y), Math.atan2(forward.x, forward.z), 0, 'YXZ');
      }
      cameraShot(mode, i, .5, vehicle, view, focus);
      axis.set(0, 0, mode === 'bus' && !vehicle.userData.forward ? -1 : 1).applyQuaternion(vehicle.quaternion);
      assert.ok(view.getWorldDirection(new Vector3()).dot(axis) > .94);
      assert.ok(view.position.clone().sub(vehicle.position).dot(axis) > (mode === 'bus' ? 1.72 : 1.24));
      assert.ok(view.position.y > 1 && focus.y > .73);
    }
  }
});

test('portrait and landscape shots hold focus, keep the sun in frame, and support rightward pan at rest', () => {
  const view = new PerspectiveCamera(), focus = new Vector3(), right = new Vector3();
  for (const mode of ['aerial', 'sunset', 'street']) for (const aspect of [.46,1.9]) {
    for (let t = 0; t <= 180; t += 2) {
      const sky = new Vector3(-.89, .08, .45 * Math.cos(t)).normalize();
      cameraShot(mode, t, aspect, null, view, focus, 0, sky);
      const target = focus.clone().project(view);
      assert.ok(Math.hypot(target.x, target.y) < 1e-6 && target.z < 1);
      if (mode === 'sunset') {
        const p = sky.clone().multiplyScalar(422).project(view);
        assert.ok(Math.abs(p.x)<1 && Math.abs(p.y)<1);
      }
      const eye = view.position.clone();
      cameraShot(mode, t, aspect, null, view, focus, -35, sky);
      assert.ok(Math.hypot(focus.x - memorialIsland.x, focus.z - memorialIsland.z) > 10);
      cameraShot(mode, t, aspect, null, view, focus, 0, sky);
      assert.ok(Math.hypot(eye.x - memorialIsland.x, eye.z - memorialIsland.z) > 12);
      right.set(1,0,0).applyQuaternion(view.quaternion);
      cameraShot(mode, t, aspect, null, view, focus, 35, sky);
      assert.ok(eye.equals(view.position) && focus.sub(eye).dot(right)>0);
    }
  }
});
