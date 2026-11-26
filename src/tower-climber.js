import * as THREE from 'three';
import { towerCenter, towerElevation, towerFacadeDepth } from './tower-layout.js';

export function makeTowerClimber(place) {
  const group = new THREE.Group();
  group.name = 'tower-climber';
  group.visible = false;
  const [x, z] = towerCenter(...place.local, place.size[1]);
  const depth = place.size[1];
  const colors = {
    shirt: new THREE.MeshStandardMaterial({ color: '#d34b3c', roughness: .85 }),
    pants: new THREE.MeshStandardMaterial({ color: '#3e4852', roughness: .92 }),
    skin: new THREE.MeshStandardMaterial({ color: '#e9b98d', roughness: .86 }),
    shoes: new THREE.MeshStandardMaterial({ color: '#4c514b', roughness: .89 }),
    hair: new THREE.MeshStandardMaterial({ color: '#5b4c40', roughness: .97 })
  };
  function piece(geometry, material, width, height, thickness, x = 0, y = 0, z = 0) {
    const object = new THREE.Mesh(geometry, colors[material]);
    object.position.set(x, y, z);
    object.scale.set(width, height, thickness);
    object.raycast = () => {};
    group.add(object);
    return object;
  }
  const shape = new THREE.BoxGeometry(1, 1, 1);
  const round = new THREE.SphereGeometry(.5, 9, 6);
  const bone = new THREE.CylinderGeometry(.5, .5, 1, 6);
  const chest = piece(shape, 'shirt', .29, .34, .176, 0, .075, 0);
  const head = piece(round, 'skin', .174, .20, .169, 0, .325, -.028);
  const hair = piece(round, 'hair', .178, .097, .178, 0, .386, -.016);
  piece(shape, 'pants', .248, .164, .158, 0, -.16, -.003);
  const arms = [], legs = [];
  for (const side of [-1, 1]) {
    arms.push({
      side, upper: piece(bone, 'shirt', .078, 1, .081), lower: piece(bone, 'skin', .061, 1, .066),
      end: piece(round, 'skin', .069, .086, .075)
    });
    legs.push({
      side, upper: piece(bone, 'pants', .092, 1, .095), lower: piece(bone, 'pants', .079, 1, .077),
      end: piece(shape, 'shoes', .086, .079, .114)
    });
  }
  const up = new THREE.Vector3(0, 1, 0);
  const start = new THREE.Vector3(), joint = new THREE.Vector3(), end = new THREE.Vector3(), axis = new THREE.Vector3();
  function aim(part, from, to) {
    axis.copy(to).sub(from);
    part.scale.y = axis.length();
    part.position.copy(from).lerp(to, .5);
    part.quaternion.setFromUnitVectors(up, axis.normalize());
  }
  group.userData.pose = (elapsed, still) => {
    const cycle = elapsed % 25;
    const progress = still ? .44 : Math.min(1, cycle / 21.7);
    const steps = progress * 14;
    const fraction = steps % 1;
    const rise = (Math.floor(steps) + THREE.MathUtils.smoothstep(fraction, .13, .87)) / 14;
    const height = towerElevation(9.65 + rise * 5.45);
    const sway = Math.sin(steps * Math.PI) * .047;
    group.position.set(x + .40 + sway, height, z + towerFacadeDepth(height, depth) + .235);
    group.visible = still || cycle < 23.6;
    chest.rotation.z = sway * 2.75;
    head.position.x = hair.position.x = sway * -.35;
    for (const { side, upper, lower, end: hand } of arms) {
      const bend = Math.cos(steps * Math.PI) * side;
      start.set(side * .121, .188, -.024);
      joint.set(side * (.224 + bend * .020), .186 + bend * .058, -.093);
      end.set(side * .188, .365 + bend * .122, -.204);
      aim(upper, start, joint);
      aim(lower, joint, end);
      hand.position.copy(end);
    }
    for (const { side, upper, lower, end: shoe } of legs) {
      const bend = -Math.cos(steps * Math.PI) * side;
      start.set(side * .071, -.203, -.021);
      joint.set(side * .158, -.328 + bend * .090, -.095);
      end.set(side * .132, -.526 + bend * .132, -.189);
      aim(upper, start, joint);
      aim(lower, joint, end);
      shoe.position.copy(end);
      shoe.rotation.z = side * .24;
    }
  };
  return group;
}
