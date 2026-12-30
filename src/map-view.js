import * as THREE from 'three';
import { dailyIslands, mainMapIslands, ranges } from './islands.js';
import { promoIsland } from './promo-screen.js';
import { elevation, shore } from './terrain.js';
import { mountainRidges } from './mountains.js';
import { placesById } from './places.js';
import { towerCenter, towerTop } from './tower-layout.js';

export const mapTarget = new THREE.Vector3(0, 0, 8);
export const mapOffset = new THREE.Vector3(21, 125, 91);

// The local coast is elongated north/south. A higher, more northerly
// view separates the islands on a phone. A shallower one gives an extra
// row of facades to a wide screen. Keep the same camera radius throughout.
export function atlasDirection(aspect) {
  const base = new THREE.Spherical().setFromVector3(mapOffset);
  const portrait = 1 - THREE.MathUtils.smoothstep(aspect, .64, 1.03);
  const wide = THREE.MathUtils.smoothstep(aspect, 1.12, 1.84);
  base.phi = THREE.MathUtils.lerp(base.phi, THREE.MathUtils.degToRad(22), portrait);
  base.theta = THREE.MathUtils.lerp(base.theta, THREE.MathUtils.degToRad(-8), portrait);
  base.phi = THREE.MathUtils.lerp(base.phi, THREE.MathUtils.degToRad(49), wide);
  return new THREE.Vector3().setFromSpherical(base);
}

const direction = mapOffset.clone().normalize();
const horizontal = new THREE.Vector3(direction.z, 0, -direction.x).normalize();
const vertical = direction.clone().cross(horizontal);

export function legacyMapSize(aspect) {
  return Math.max(67, 50 / aspect);
}

function bounds(grounds) {
  const position = new THREE.Vector3();
  const half = { x: 0, y: 0 };
  for (const ground of grounds) {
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

// The shoreline and rooftops are static. Boats, people and waves still move,
// but the projection of the outline changes only with the angle or HUD bounds.
export function fixedOutlineFrame(points) {
  let last, bounds;
  const angle = new THREE.Vector3();
  return (backward, view) => {
    if (!bounds || last.width !== view.width || last.height !== view.height ||
        last.top !== view.top || last.bottom !== view.bottom || last.right !== view.right ||
        angle.distanceToSquared(backward) > 1e-16) {
      bounds = overviewFrame(points, backward, view);
      last = { ...view };
      angle.copy(backward);
    }
    return bounds;
  };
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

// Fit all eight corners of the cutaway within the clear part of the HUD.
// Orthographic zoom is measured against the full viewport height.
export function interiorZoom(size, direction, view, baseSize) {
  const [width, depth] = size;
  const back = direction.clone().normalize();
  const right = new THREE.Vector3(back.z, 0, -back.x).normalize();
  const up = back.clone().cross(right);
  const extent = axis => Math.abs(axis.x) * (width + .32) +
    Math.abs(axis.y) * 2.04 + Math.abs(axis.z) * (depth + .32);
  const availableWidth = Math.max(1, view.width - (view.right ?? 0) - 24);
  const availableHeight = Math.max(1, view.height - view.top - view.bottom - 18);
  return 2 * baseSize / view.height * .88 *
    Math.min(availableWidth / extent(right), availableHeight / extent(up));
}

// Follow the shortest arc around the point of interest, even at north.
// For a long push-in, travel across the map while the view is still wide.
// This avoids a last-second sideways rush across a doorway at high zoom.
export function mapApproach(from, to, zoomFrom, zoomTo) {
  const start = new THREE.Spherical().setFromVector3(from);
  const end = new THREE.Spherical().setFromVector3(to);
  const arc = Math.atan2(Math.sin(end.theta-start.theta),Math.cos(end.theta-start.theta));
  const ratio = zoomTo/zoomFrom;
  const duration = Math.min(980, 560 + 115*Math.abs(Math.log(ratio)) + Math.abs(arc)*74);
  return {
    duration,
    sample(t, camera) {
      const u = THREE.MathUtils.smootherstep(t,0,1);
      const magnification = ratio**u;
      camera.zoom = t>=1 ? zoomTo : zoomFrom*magnification;
      camera.position.setFromSphericalCoords(
        THREE.MathUtils.lerp(start.radius,end.radius,u),
        THREE.MathUtils.lerp(start.phi,end.phi,u), start.theta+u*arc);
      return Math.abs(ratio-1)<.001 ? u : (1-1/magnification)/(1-1/ratio);
    }
  };
}
