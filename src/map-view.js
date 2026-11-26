import * as THREE from 'three';
import { dailyIslands, mainMapIslands, ranges } from './islands.js';
import { promoIsland } from './promo-screen.js';
import { elevation, shore } from './terrain.js';
import { mountainRidges } from './mountains.js';
import { placesById } from './places.js';
import { towerCenter, towerTop } from './tower-layout.js';

export const mapTarget = new THREE.Vector3(0, 0, 8);
export const mapOffset = new THREE.Vector3(21, 125, 91);

const direction = mapOffset.clone().normalize();
const horizontal = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
const vertical = direction.clone().cross(horizontal);

export function legacyMapSize(aspect) {
  return Math.max(67, 50 / aspect);
}

export function modelBoundsPoints({ x, z, modelBounds: [min, max] }) {
  const points = [];
  for (const dx of [min[0], max[0]]) for (const y of [min[1], max[1]]) for (const dz of [min[2], max[2]]) {
    points.push(new THREE.Vector3(x + dx, y, z + dz));
  }
  return points;
}

function bounds(grounds) {
  const position = new THREE.Vector3();
  const half = { x: 0, y: 0 };
  for (const ground of grounds) {
    if (ground.modelBounds) {
      for (const point of modelBoundsPoints(ground)) {
        point.sub(mapTarget);
        half.x = Math.max(half.x, Math.abs(point.dot(horizontal)));
        half.y = Math.max(half.y, Math.abs(point.dot(vertical)));
      }
      continue;
    }
    for (let index = 0; index < 48; index++) {
      const angle = index * Math.PI / 24;
      const radius = shore(angle, ground.radius, ground.seed) * 1.1;
      position.set(ground.x + Math.cos(angle) * radius, 0, ground.z + ground.along * Math.sin(angle) * radius).sub(mapTarget);
      half.x = Math.max(half.x, Math.abs(position.dot(horizontal)));
      half.y = Math.max(half.y, Math.abs(position.dot(vertical)));
    }
    let summit = position.set(ground.x, 9, ground.z);
    if (ground.id === 'mall-island') {
      const tower = placesById.get('tower');
      const [x, z] = towerCenter(...tower.local, tower.size[1]);
      summit = position.set(ground.x + x, towerTop, ground.z + z);
    }
    const summits = ground.biome === 'mountain' ? mountainRidges(ground, elevation) : [summit];
    for (const summit of summits) half.y = Math.max(half.y, Math.abs(summit.sub(mapTarget).dot(vertical)));
  }
  return half;
}

const playable = bounds([...mainMapIslands, ...dailyIslands, promoIsland]);
const entireMap = bounds([...mainMapIslands, ...dailyIslands, promoIsland, ...ranges]);

export function overviewHalfSize(aspect) {
  const fit = aspect >= 1.35 ? entireMap : playable;
  return Math.max(legacyMapSize(aspect), (fit.y + 5) / .94, (fit.x + 5) / (aspect * .95));
}

export function overviewFrame(points, backward, { width, height, top, bottom, right: drawerWidth = 0 }) {
  const right = new THREE.Vector3(backward.z, 0, -backward.x).normalize();
  const up = new THREE.Vector3().crossVectors(backward, right);
  let left = Infinity, rightmost = -Infinity, low = Infinity, high = -Infinity;
  const relative = new THREE.Vector3();
  for (const point of points) {
    relative.copy(point).sub(mapTarget);
    const x = relative.dot(right), y = relative.dot(up);
    left = Math.min(left, x);
    rightmost = Math.max(rightmost, x);
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  const scale = Math.max((rightmost - left) / Math.max(1, width - drawerWidth - 22),
    (high - low) / Math.max(1, height - top - bottom));
  const centerX = (left + rightmost + drawerWidth * scale) / 2;
  const centerY = (low + high + (top - bottom) * scale) / 2;
  return { centerX, centerY, half: height * scale / 2 };
}

export function clearCameraDepth(camera, target, backward, worldBounds, waterLevel) {
  const nearCorner = new THREE.Vector3(
    backward.x >= 0 ? worldBounds.max.x : worldBounds.min.x,
    worldBounds.max.y,
    backward.z >= 0 ? worldBounds.max.z : worldBounds.min.z
  );
  const farCorner = new THREE.Vector3(
    backward.x >= 0 ? worldBounds.min.x : worldBounds.max.x,
    worldBounds.min.y,
    backward.z >= 0 ? worldBounds.min.z : worldBounds.max.z
  );
  const distance = camera.position.distanceTo(target);
  const groundClearance = (waterLevel + 2 - target.y - camera.bottom / camera.zoom *
    Math.hypot(backward.x, backward.z)) / backward.y;
  const safe = Math.max(distance, nearCorner.sub(target).dot(backward) + 6, groundClearance);
  if (safe > distance + .001) camera.position.copy(target).addScaledVector(backward, safe);
  return Math.max(950, safe - farCorner.sub(target).dot(backward) + 30);
}
