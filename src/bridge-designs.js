import * as THREE from 'three';

import { stationWalkwayWidth } from './rail-geometry.js';
import { bridgeDesigns } from './bridge-references.js';

const unit = new THREE.BoxGeometry(1, 1, 1);
const worldUp = new THREE.Vector3(0, 1, 0);

export function makeBridgeDesign(id, deck, width) {
  const config = bridgeDesigns[id];
  if (!config) return null;
  const a = deck[0], b = deck.at(-1);
  const direction = b.clone().sub(a).normalize();
  const lateral = new THREE.Vector3(direction.z, 0, -direction.x);
  const at = (t, y, x = 0) => a.clone().lerp(b, t).addScaledVector(lateral, x).addScaledVector(worldUp, y);
  const group = new THREE.Group();
  group.userData.bridge = id;
  const matrix = new THREE.Object3D();
  const pieces = [];
  const beam = (start, end, size, depth = size, color = config.color) => {
    matrix.position.copy(start).lerp(end, .5);
    matrix.quaternion.setFromUnitVectors(worldUp, end.clone().sub(start).normalize());
    matrix.scale.set(size, start.distanceTo(end) + .025, depth);
    matrix.updateMatrix();
    pieces.push({ matrix: matrix.matrix.clone(), color });
  };
  const edge = width * .48;
  const arch = (left, right, height, side, size) => {
    let previous = at(left, .22, side);
    for (let i = 1; i <= 20; i++) {
      const t = left + (right - left) * i / 20;
      const y = .22 + Math.sin(Math.PI * i / 20) * height;
      const p = at(t, y, side);
      beam(previous, p, size);
      if (i % 3 === 0) beam(at(t, .14, side), p, .045);
      previous = p;
    }
  };
  const portal = (t, y, size, cap = config.color) => {
    for (const side of [-edge, edge]) beam(at(t, .1, side), at(t, y, side), size);
    beam(at(t, y, -edge), at(t, y, edge), size, size * 1.5, cap);
  };
  if (config.style === 'portal') {
    let last = at(.18, .08, -edge * 1.16);
    for (let i = 1; i <= 12; i++) {
      const th = i * Math.PI / 12;
      const next = at(.18, .08 + 2.2 * Math.sin(th), -edge * 1.16 * Math.cos(th));
      beam(last, next, .19, .28);
      last = next;
    }
  } else if (config.style === 'truss') {
    for (let i = 0; i <= 6; i++) {
      const t = .07 + .86 * i / 6;
      portal(t, 1.85, .105);
      if (i === 6) break;
      const next = t + .86 / 6;
      for (const side of [-edge, edge]) {
        beam(at(t, 1.85, side), at(next, 1.85, side), .112);
        beam(at(t, i % 2 ? 1.85 : .19, side), at(next, i % 2 ? .19 : 1.85, side), .091);
      }
    }
  } else if (config.style === 'towers' || config.style === 'suspension') {
    const tower = config.style === 'towers', y = tower ? 3.9 : 2.6;
    for (const t of [.28, .72]) {
      portal(t, y, tower ? .48 : .14, '#527982');
      if (tower) for (const side of [-edge, edge]) beam(at(t, y, side), at(t, y + .42, side), .28, .29, '#52646a');
    }
    if (tower) beam(at(.28, y - .68), at(.72, y - .68), .32, .32, '#65848b');
    for (const side of [-edge, edge]) {
      let previous = at(0, .24, side);
      for (let i = 1; i <= 25; i++) {
        const t = i / 25;
        const rise = t < .28 ? t / .28 : t > .72 ? (1 - t) / .28 : .40 + .60 * ((t - .50) / .22) ** 2;
        const next = at(t, .22 + (y - .22) * rise, side);
        beam(previous, next, .061, .061, '#77938c');
        if (i % 2 === 0) beam(at(t, .18, side), next, .029);
        previous = next;
      }
    }
  } else if (config.style === 'fan' || config.style === 'viaduct') {
    const single = config.style === 'fan';
    for (const t of single ? [.37] : [.23, .50, .77]) {
      const top = at(t + (single ? -.075 : 0), single ? 5.0 : 3.0, single ? -edge : 0);
      for (const side of [-edge, edge]) {
        beam(at(t, .04, side), top, single ? .26 : .142);
        for (const sign of [-1, 1]) for (let i = 1; i <= 4; i++) {
          const attach = t + sign * i * (single ? (sign > 0 ? .123 : .069) : .027);
          beam(at(attach, .12, side), top.clone().addScaledVector(worldUp, -i * .13), .041, .041, '#9eafa6');
        }
      }
    }
  } else if (config.style === 'village') {
    for (const side of [-edge, edge]) {
      beam(at(.01, .48, side), at(.99, .48, side), .10, .075);
      for (let i = 0; i <= 18; i++) {
        const t = .01 + .98 * i / 18;
        beam(at(t, .04, side), at(t, .49, side), .086, .085);
      }
    }
  } else if (config.style === 'box') {
    for (const side of [-edge, edge]) for (let i = 0; i < 24; i++) {
      const distance = t => .15 + .35 * Math.sin(t * Math.PI * 4) ** 2;
      beam(at(i / 24, distance(i / 24), side), at((i + 1) / 24, distance((i + 1) / 24), side), .14, .13);
    }
  } else {
    for (const side of [-edge, edge]) {
      if (config.style === 'moon') {
        arch(.06, .62, 2.96, side, .16);
        arch(.62, .95, 1.54, side, .125);
      } else {
        arch(.05, .35, 2.35, side, .15);
        const gap = id==='housing-services-island' && side<0 ? (stationWalkwayWidth/2+.13)/a.distanceTo(b) : 0;
        arch(.35, .65-gap, 2.9, side, .15);
        arch(.65+gap, .95, 2.35, side, .15);
      }
    }
  }
  const batch = new THREE.InstancedMesh(unit, new THREE.MeshStandardMaterial({ roughness: .73, metalness: .12 }), pieces.length);
  for (const [i, piece] of pieces.entries()) {
    batch.setMatrixAt(i, piece.matrix);
    batch.setColorAt(i, new THREE.Color(piece.color));
  }
  batch.computeBoundingSphere();
  batch.castShadow = true;
  batch.receiveShadow = true;
  group.add(batch);
  return group;
}
