import { districtPlots } from './district-layout.js';
import { walkwayOpen } from './routes.js';
import { vehicleRoadPoint } from './okinawa.js';
import * as THREE from 'three';
import { islands, dailyIslands, inset, okinawa, groundById } from './islands.js';
import { elevation, shore } from './terrain.js';
import { places } from './places.js';
import { landmarkLots } from './architecture.js';
import { bridgePath } from './bridges.js';
import { links, dailyLinks } from './islands.js';
import { markNightLight } from './night-lighting.js';

const overseasRoad = Array.from({length: 100}, (_, n) => vehicleRoadPoint(n / 99, new THREE.Vector3()));
function usable(island, x, z) {
  const plot = districtPlots[island.id];
  if (plot && Math.abs(x - plot[0]) < plot[2] / 2 + .25 && Math.abs(z - plot[1]) < plot[3] / 2 + .25) return false;
  if (!walkwayOpen(island, x, z, .25)) return false;
  if (island === okinawa && overseasRoad.some(point => Math.hypot(point.x - island.x - x, point.z - island.z - z) < 1.45)) return false;
  if (island.biome === 'beach' && z > .5 || island === okinawa && z > 10) return false;
  const a = Math.atan2(z / island.along, x);
  if (Math.hypot(x, z / island.along) >= shore(a, island.radius, island.seed) * .69) return false;
  return !places.some(place => place.island === island.id &&
    Math.abs(x - place.local[0]) < place.size[0] / 2 + .8 &&
    Math.abs(z - place.local[1]) < place.size[1] / 2 + .8);
}

export function makeStreetLights(promoIsland) {
  const group = new THREE.Group();
  const anchors = [];
  for (const island of [...islands, ...dailyIslands, inset, okinawa, promoIsland]) {
    const lot = landmarkLots[island.id];
    for (const [x, z] of [[-3.5, 3.6], [3.5, 3.5], [-3.5, -3.6], [3.5, -3.5]]) {
      const px = x * Math.min(1, island.radius / 8.5), pz = z * Math.min(1, island.radius / 8.5);
      if (!usable(island, px, pz) || lot && Math.abs(px - lot[0]) < lot[2] / 2 + .4 && Math.abs(pz - lot[1]) < lot[3] / 2 + .4) continue;
      anchors.push([island.x + px, elevation(px, pz, island) + .11, island.z + pz, 2.55, 1]);
    }
  }
  for (const place of places) {
    const island = groundById.get(place.island);
    const [x, z] = place.local;
    const front = z + place.size[1] / 2 + .39;
    if (place.id !== 'yanbaru') anchors.push([island.x + x, Math.max(1.68, elevation(x, front, island) + .13), island.z + front, 2.2, .72]);
  }
  for (const [from, to] of [...links, ...dailyLinks]) {
    const points = bridgePath(from, to);
    const raised = points.length === 4;
    const middle = points[1].clone().lerp(points[2], .5);
    anchors.push([middle.x, middle.y + .025, middle.z, raised ? 2.15 : 1.22, .73]);
  }

  const size = 64, bytes = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const r = Math.min(1, Math.hypot(x / (size - 1) * 2 - 1, y / (size - 1) * 2 - 1));
    bytes.set([255, 208, 135, 185 * (1 - r * r) ** 3], (y * size + x) * 4);
  }
  const map = new THREE.DataTexture(bytes, size, size);
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const pools = markNightLight(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide
  }), anchors.length));
  pools.raycast = () => {};
  const stamp = new THREE.Object3D();
  stamp.rotation.x = -Math.PI / 2;
  const posts = anchors.filter(anchor => anchor[4] === 1);
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(.035, .06, 1.5, 8), new THREE.MeshStandardMaterial({ color: '#627071' }), posts.length);
  const tops = markNightLight(new THREE.InstancedMesh(new THREE.SphereGeometry(.10, 8, 5),
    new THREE.MeshBasicMaterial({ color: '#ffdc96', toneMapped: false }), posts.length));
  anchors.forEach(([x, y, z, size], i) => {
    stamp.position.set(x, y, z);
    stamp.scale.set(size * 1.28, size * 1.28, 1);
    stamp.updateMatrix();
    pools.setMatrixAt(i, stamp.matrix);
  });
  stamp.rotation.x = 0;
  stamp.scale.setScalar(1);
  posts.forEach(([x, y, z], i) => {
    stamp.position.set(x, y + .65, z);
    stamp.updateMatrix();
    stems.setMatrixAt(i, stamp.matrix);
    stamp.position.y += .76;
    stamp.updateMatrix();
    tops.setMatrixAt(i, stamp.matrix);
  });
  group.add(pools, stems, tops);
  const lights = Array.from({ length: 4 }, () => {
    const light = new THREE.PointLight('#ffd8a1', 0, 10, 2);
    group.add(light);
    return light;
  });
  return {
    group,
    focus(target, night, close) {
      const nearest = night && close ? anchors.filter(point => Math.hypot(point[0] - target.x, point[2] - target.z) < 19)
        .sort((a, b) => Math.hypot(a[0] - target.x, a[2] - target.z) - Math.hypot(b[0] - target.x, b[2] - target.z)) : [];
      for (const [i, light] of lights.entries()) {
        const point = nearest[i];
        light.intensity = point ? 15 : 0;
        if (point) light.position.set(point[0], point[1] + 1.46, point[2]);
      }
    }
  };
}
