import { bridgeSurface } from './bridge-surfaces.js';
import * as THREE from 'three';
import { dailyLinks, districtLinks, groundById, links } from './islands.js';
import { railPoint } from './rail-geometry.js';
import { nightBatch } from './night-lighting.js';
import { makeBridgeDesign } from './bridge-designs.js';
import { shorePoint } from './terrain.js';
import { reflectMaterial } from './art-light.js';

const stone = new THREE.MeshStandardMaterial({ color: '#898c84', roughness: .91 });
const road = new THREE.MeshStandardMaterial({ color: '#c9ad83', roughness: .98 });
const glass = reflectMaterial(new THREE.MeshStandardMaterial({
  color: '#91a9a2', roughness: .34, metalness: .27, transparent: true, opacity: .35, depthWrite: false
}), .70);
const box = new THREE.BoxGeometry(1, 1, 1);
const cylinder = new THREE.CylinderGeometry(.24, .39, 1, 6);
const elevation = 4.60;
const isPlazaChannel = (from, to) => from === 'migration' && to === 'gender';
const districtDestinations = new Set(districtLinks.map(([, to]) => to));
const centerline = Array.from({ length: 720 }, (_, i) => railPoint(i / 720));
const liftLandings = districtLinks.flatMap(([from, to]) => {
  const points = bridgePath(from, to);
  return [points[0], points.at(-1)];
});

function slab(group, point, width, height, depth, material, angle = 0) {
  const mesh = new THREE.Mesh(box, material);
  mesh.position.copy(point);
  mesh.scale.set(width, height, depth);
  mesh.rotation.y = angle;
  group.add(mesh);
  return mesh;
}

function span(group, a, b, y, width, height, material) {
  const point = a.clone().lerp(b, .5).setY(y);
  const length = a.distanceTo(b);
  const mesh = slab(group, point, width, height, length + .08, material, Math.atan2(b.x - a.x, b.z - a.z));
  mesh.rotation.order = 'YXZ';
  mesh.rotation.x = -Math.asin((b.y - a.y) / length);
  return mesh;
}

export function bridgePath(fromId, toId) {
  const from = groundById.get(fromId), to = groundById.get(toId);
  const approaches = (a, b) => shorePoint(a, b, a.id === 'environment' && b.id === 'beach-island' ? .60 : .84);
  const start = approaches(from, to), end = approaches(to, from);
  if (districtDestinations.has(fromId) || districtDestinations.has(toId)) {
    return [start, start.clone().setY(elevation), end.clone().setY(elevation), end];
  }
  if (toId === 'red-tile-village') return [start, start.clone().lerp(end, 1/3), start.clone().lerp(end, 2/3), end];
  const length = start.distanceTo(end);
  const perpendicular = new THREE.Vector3(end.z - start.z, 0, start.x - end.x).normalize();
  const middle = start.clone().lerp(end, .5).addScaledVector(perpendicular, Math.min(2, length * .10));
  if (isPlazaChannel(fromId, toId)) {
    const height = 3.05;
    return [start, start.clone().lerp(middle, .67).setY(height), middle.setY(height),
      middle.clone().lerp(end, .30).setY(height), end];
  }
  return [start, middle, end];
}

export function bridgeLiftAt(point) {
  return liftLandings.some(dock => Math.abs(point.x - dock.x) <= .08 && Math.abs(point.z - dock.z) <= .08);
}

function post(group, point, top) {
  const mesh = new THREE.Mesh(cylinder, stone);
  mesh.scale.y = top + .12;
  mesh.position.copy(point).setY((top - .12) / 2);
  group.add(mesh);
}

function lift(group, base, direction) {
  const angle = Math.atan2(direction.x, direction.z);
  const up = elevation - base.y;
  const transverse = new THREE.Vector3(direction.z, 0, -direction.x);
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      const corner = base.clone().addScaledVector(transverse, side * 1.03).addScaledVector(direction, end * .83);
      slab(group, corner.setY(base.y + up / 2 + .41), .14, up + .95, .15, stone, angle);
    }
    const wall = base.clone().addScaledVector(transverse, side * 1.05).setY(base.y + up / 2 + .40);
    slab(group, wall, .05, up + .70, 1.51, glass, angle);
  }
  slab(group, base.clone().setY(elevation + 1.17), 2.22, .16, 1.90, stone, angle);
  slab(group, base.clone().setY(base.y - .09), 2.13, .18, 1.87, road, angle);
  const floor = slab(group, base.clone().setY(base.y - .05), 1.82, .10, 1.48, road, angle);
  return { base, floor };
}

export function makeBridges() {
  const group = new THREE.Group();
  const lifts = [];
  const lamps = [];
  for (const [from, to] of [...links, ...dailyLinks]) {
    const points = bridgePath(from, to);
    const surface = bridgeSurface(from, to);
    const raised = districtDestinations.has(to);
    const channel = isPlazaChannel(from, to);
    const deck = raised ? points.slice(1, -1) : points;
    const design = makeBridgeDesign(to, deck, to === 'red-tile-village' ? 2.6 : raised ? 2.05 : 1.35);
    if (design) group.add(design);
    if (raised) {
      const direction = points.at(-1).clone().sub(points[0]).normalize();
      lifts.push(lift(group, points[0], direction), lift(group, points.at(-1), direction));
      const length = deck[0].distanceTo(deck[1]);
      const sections = Math.ceil(length / 7);
      for (let index = 1; index < sections; index++) {
        const point = deck[0].clone().lerp(deck[1], index / sections);
        if (centerline.every(railPoint => Math.hypot(railPoint.x - point.x, railPoint.z - point.z) > 3.4)) post(group, point, elevation - .26);
      }
    }
    for (let index = 1; index < deck.length; index++) {
      const a = deck[index - 1], b = deck[index];
      const village = to === 'red-tile-village';
      const width = village ? 2.6 : raised ? 2.05 : 1.35;
      const floor = span(group, a, b, (a.y + b.y) / 2 - .16, width, .32, surface.deck);
      if (design || village) floor.userData.bridge = to;
      floor.receiveShadow = true;
      const offset = new THREE.Vector3(b.z - a.z, 0, a.x - b.x).normalize();
      if (village) {
        for (const [shift, paint, stripeWidth] of [[-.65, '#77988c', 1.24], [.65, '#d1b992', 1.24], [0, '#e6d8ab', .055]]) {
          const delta = offset.clone().multiplyScalar(shift);
          span(group, a.clone().add(delta), b.clone().add(delta), a.y + .011, stripeWidth, .022,
            new THREE.MeshStandardMaterial({ color: paint, roughness: .94 }));
        }
      }
      for (const side of [-1, 1]) {
        const shift = side * (width / 2 - .07);
        span(group, a.clone().addScaledVector(offset, shift), b.clone().addScaledVector(offset, shift), (a.y + b.y) / 2 + .12, .12, .24, surface.rail);
      }
      if (channel) {
        if (index === 1 || index === deck.length - 1) {
          const support = index === 1 ? b : a;
          post(group, support, support.y - .3);
        }
      } else if (!raised && (!village || index < deck.length - 1)) post(group, village ? b : a.clone().lerp(b, .68), 1.48);
      const count = Math.max(1, Math.floor(a.distanceTo(b) / 5.3));
      const angle = Math.atan2(b.x - a.x, b.z - a.z);
      for (let slot = 0; slot < count; slot++) {
        const pos = a.clone().lerp(b, (slot + .5) / count).addScaledVector(offset, (slot % 2 ? -1 : 1) * (width / 2 - .16));
        lamps.push({ x: pos.x, y: pos.y + .17, z: pos.z, w: .14, h: .11, d: .22, paint: '#f8d5a1', angle });
      }
    }
  }
  for (const { base } of lifts) lamps.push({ x: base.x, y: elevation + 1.28, z: base.z, w: .30, h: .12, d: .30, paint: '#ffe7bb' });
  group.add(nightBatch(lamps));
  return {
    group,
    syncLifts(people) {
      for (const { base, floor } of lifts) {
        let y = base.y;
        for (const point of people) {
          if (point.y <= base.y || point.y > elevation ||
              Math.abs(point.x - base.x) > .08 || Math.abs(point.z - base.z) > .08) continue;
          y = point.y;
          break;
        }
        floor.position.y = y - .05;
      }
    }
  };
}
