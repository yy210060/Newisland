import { districtPlots } from './district-layout.js';
import { advanceGait, standingScale, walkingRate } from './walking-animation.js';
import { bodyStep, humanLeg, humanStep } from './human-gait.js';
import { makeCozyPeople } from './cozy-people.js';
import { walkwayOpen } from './routes.js';
import * as THREE from 'three';
import { groundById, okinawa } from './islands.js';
import { staffPlots } from './ground-details.js';
import { groundHeight } from './okinawa.js';
import { elevation } from './terrain.js';

const posts = [...staffPlots,
  { island: 'airport-island', x: -5.27, z: 5.85 }, { island: 'care-island', x: 2.36, z: -.9 },
  { island: 'civic-services-island', x: 3.91, z: .5 }, { island: 'harbor-island', x: 1.15, z: 1.65 },
  { island: 'okinawa', x: -9.1, z: 11.1 }, { island: 'okinawa', x: 2.6, z: 2.51 },
  { island: 'okinawa', x: 8.9, z: 4.55 }, { island: 'okinawa', x: 10.25, z: -6.67 }
].filter(post => {
  const [x, z, width, depth] = districtPlots[post.island];
  return (Math.abs(post.x - x) > width / 2 + .43 || Math.abs(post.z - z) > depth / 2 + .43)
    && walkwayOpen(groundById.get(post.island), post.x, post.z, .61);
});

const material = new THREE.MeshStandardMaterial({ roughness: .92 });
const palette = ['#b19861', '#6f888e', '#7d927b', '#a1765f', '#b09274'];

export function makeStaff(invalidate) {
  const group = new THREE.Group();
  group.userData.sceneryStaff = true;
  const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.13, 1), material, posts.length);
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(.28, .34, .21), material, posts.length);
  const limb = new THREE.CylinderGeometry(.5, .5, 1, 7);
  const legs = new THREE.InstancedMesh(limb, material, posts.length * 2);
  const calves = new THREE.InstancedMesh(limb, material, posts.length * 2);
  const arms = new THREE.InstancedMesh(limb, material, posts.length * 2);
  const forearms = new THREE.InstancedMesh(limb, material, posts.length * 2);
  const shoes = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, posts.length * 2);
  const caps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.13, .16, .08, 8), material, posts.length);
  group.add(head, body, legs, calves, arms, forearms, shoes, caps);
  for (const mesh of group.children) {
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
  }
  const color = new THREE.Color(), local = new THREE.Object3D();
  const locations = posts.map(post => {
    const island = groundById.get(post.island);
    const y = island === okinawa ? groundHeight(post.x, post.z) : elevation(post.x, post.z, island);
    return new THREE.Vector3(island.x + post.x, y, island.z + post.z);
  });
  const people = locations.map(position => ({ point: position.clone(), phase: 0, angle: 0, motion: 0 }));
  const wardrobe = posts.map((_, index) => ({ id: 'scenery-staff-' + index, kind: 'staff' }));
  const appearances = wardrobe.map((_, index) => ({
    skin: ['#bb8e69', '#d4ab85', '#9c745a'][index % 3], hair: '#50433c', shirt: palette[index % palette.length]
  }));
  const positions = new Map(wardrobe.map(({ id }, index) => [id, people[index].point]));
  const art = makeCozyPeople(group, wardrobe, appearances, invalidate, 1);
  const next = new THREE.Vector3();
  for (let i = 0; i < posts.length; i++) {
    body.setColorAt(i, color.set(palette[i % palette.length]));
    caps.setColorAt(i, color.set(i % 3 === 0 ? '#c5a573' : '#5c5d52'));
    head.setColorAt(i, color.set(['#bb8e69', '#d4ab85', '#9c745a'][i % 3]));
    for (let side = 0; side < 2; side++) {
      const index = i * 2 + side;
      for (const mesh of [legs, calves, shoes]) mesh.setColorAt(index, color.set('#555f5d'));
      for (const mesh of [arms, forearms]) mesh.setColorAt(index, color.set(palette[i % palette.length]));
    }
  }
  function update(seconds) {
    for (let i = 0; i < posts.length; i++) {
      const at = locations[i], time = seconds * walkingRate * (.37 + (i % 3) * .07) + i * 2.3;
      const gait = people[i], radius = i % 3 === 0 ? .23 : 0;
      next.set(at.x + Math.cos(time) * radius, at.y, at.z + Math.sin(time) * radius);
      advanceGait(gait, gait.point, next, .65);
      gait.point.copy(next);
      if (art.pose(i, next, gait, standingScale * .80, appearances[i].shirt, 'walk')) {
        local.scale.setScalar(.0001);
        local.updateMatrix();
        for (const mesh of [head, body, caps]) mesh.setMatrixAt(i, local.matrix);
        for (const mesh of [legs, calves, arms, forearms, shoes]) {
          mesh.setMatrixAt(i * 2, local.matrix);
          mesh.setMatrixAt(i * 2 + 1, local.matrix);
        }
        continue;
      }
      const cos = Math.cos(gait.angle), sin = Math.sin(gait.angle);
      const place = (mesh, index, x, y, z, w = 1, h = 1, d = 1, pitch = 0) => {
        local.position.set(next.x + (cos * x + sin * z) * standingScale, next.y + y * standingScale,
          next.z + (cos * z - sin * x) * standingScale);
        local.rotation.set(pitch, gait.angle, 0, 'YXZ');
        local.scale.set(w, h, d).multiplyScalar(standingScale);
        local.updateMatrix();
        mesh.setMatrixAt(index, local.matrix);
      };
      const segment = (mesh, index, x, ay, az, by, bz, width) =>
        place(mesh, index, x, (ay + by) / 2, (az + bz) / 2, width,
          Math.hypot(by - ay, bz - az) + .026, width, Math.atan2(bz - az, by - ay));
      const { rise } = bodyStep(gait.phase, gait.motion);
      place(head, i, 0, .69 + rise, 0);
      place(body, i, 0, .45 + rise, 0);
      place(caps, i, 0, .819 + rise, 0);
      for (const side of [-1, 1]) {
        const leg = i * 2 + (side > 0 ? 1 : 0);
        const { reach, lift, swing, pitch } = humanStep(gait.phase, side, gait.motion, .65 / standingScale);
        const footY = .049 + Math.abs(pitch) * .059;
        const { kneeY, kneeZ } = humanLeg(reach, lift, rise, footY);
        segment(legs, leg, side * .081, .389 + rise, 0, kneeY, kneeZ, .096);
        segment(calves, leg, side * .081, kneeY, kneeZ, footY + lift, reach, .090);
        place(shoes, leg, side * .081, footY + lift, reach + .03, .099, .086, .150, pitch);
        segment(arms, leg, side * .16, .57 + rise, 0, .44 + rise, swing * .64, .082);
        segment(forearms, leg, side * .16, .44 + rise, swing * .64, .33 + rise, .038 + swing, .072);
      }
    }
    for (const mesh of group.children) if (mesh.isInstancedMesh) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return { group, update, showDetails: (target, close) => art.show(target, close, positions) };
}
