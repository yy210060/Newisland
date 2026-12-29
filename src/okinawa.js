import * as THREE from 'three';
import { okinawa } from './islands.js';
import { terrainSampler } from './terrain.js';

export const okinawaRunway = { x: 0, z: 14, length: 28, width: 4.05, surface: 1.8 };
const roadPoints = [[-7, 7.52], [-10.8, 5.8], [-16, 1], [-17, -10], [-10, -19], [0, -21], [13.8, -12.5],
  [15.2, -2.2], [12.5, 5.52], [8.2, 7.61], [4.0, 7.43], [-3.7, 7.34]];
const curve = new THREE.CatmullRomCurve3(roadPoints.map(([x, z]) => new THREE.Vector3(x, 0, z)), true);
// Let the terrain worker deliver the same triangles used by the road first.
let islandSample;
export function groundHeight(x,z){
  islandSample??=terrainSampler(okinawa);
  return islandSample(x,z);
}

export function roadPosition(t, target = new THREE.Vector3()) {
  return curve.getPointAt(t, target);
}

export function roadFacing(x, z) {
  const point = new THREE.Vector3();
  let nearestDistance = Infinity, heading = 0;
  for (let i = 0; i < 360; i++) {
    roadPosition(i / 360, point);
    const dx = point.x - x, dz = point.z - z;
    const distance = dx * dx + dz * dz;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      heading = Math.atan2(dx, dz);
    }
  }
  return heading;
}

export function roadPoint(t, target, world = false) {
  roadPosition(t, target);
  target.y = groundHeight(target.x, target.z) - .035;
  if (world) target.add(new THREE.Vector3(okinawa.x, 0, okinawa.z));
  return target;
}

export const shopStop = .8603;
export const busStops = [[0, 2.25, '潮港航空站'], [shopStop, 2.55, '海陶工坊']];
export function okinawaRoadClearings() {
  return Array.from({ length: 52 }, (_, i) => {
    const { x, z } = roadPosition(i / 52);
    return { local: [x, z], size: [2.7, 2.7] };
  }).concat(busStops.map(([turn, forward]) => {
    const p = shuttleStep(turn, false, forward, -1.72);
    return { local: [p.x - okinawa.x, p.z - okinawa.z], size: [1.65, 1.02] };
  }));
}

const sampledRoad = Array.from({ length: 181 }, (_, i) => roadPoint(i / 180, new THREE.Vector3(), true));
export function vehicleRoadPoint(t, target) {
  const index = Math.min(179, Math.max(0, Math.floor(t * 180)));
  return target.copy(sampledRoad[index]).lerp(sampledRoad[index + 1], Math.max(0, Math.min(1, t * 180 - index)));
}

const wrapRoad = t => (t % 1 + 1) % 1;
const laneSamples = 320;
const lanes = [-.48, .48].map(offset => Array.from({ length: laneSamples + 1 }, (_, i) => {
  const t = wrapRoad(i / laneSamples), point = roadPosition(t);
  const tangent = roadPosition(wrapRoad(t + .006)).sub(roadPosition(wrapRoad(t - .006))).normalize();
  point.x += tangent.z * offset;
  point.z -= tangent.x * offset;
  point.y = groundHeight(point.x, point.z) - .018;
  point.x += okinawa.x;
  point.z += okinawa.z;
  return point;
}));

function lanePoint(turn, lane, target) {
  const step = wrapRoad(turn) * laneSamples, index = Math.floor(step);
  return target.copy(lane[index]).lerp(lane[index + 1], step - index);
}

export function shuttleRoadPoint(turn, target) {
  return lanePoint(turn, lanes[0], target);
}

export function shuttleStep(turn, returning = false, forward = .74, side = .44) {
  const point = shuttleRoadPoint(turn, new THREE.Vector3());
  const tangent = shuttleRoadPoint(turn + .001, new THREE.Vector3())
    .sub(shuttleRoadPoint(turn - .001, new THREE.Vector3())).setY(0).normalize();
  if (returning) tangent.negate();
  point.x += tangent.x * forward + tangent.z * side;
  point.z += tangent.z * forward - tangent.x * side;
  point.y = groundHeight(point.x - okinawa.x, point.z - okinawa.z) + .045;
  return point;
}

const before = new THREE.Vector3(), after = new THREE.Vector3(), lead = new THREE.Vector3(), trail = new THREE.Vector3();
export function driftRoadPose(turn, target, shuttle) {
  lanePoint(turn, lanes[1], target);
  lanePoint(turn - .004, lanes[1], before);
  lanePoint(turn + .004, lanes[1], after);
  lanePoint(turn - .015, lanes[1], trail);
  lanePoint(turn + .015, lanes[1], lead);
  const heading = Math.atan2(after.x - before.x, after.z - before.z);
  const first = Math.atan2(before.x - trail.x, before.z - trail.z);
  const next = Math.atan2(lead.x - after.x, lead.z - after.z);
  const curvature = Math.atan2(Math.sin(next - first), Math.cos(next - first));
  const near = shuttle ? THREE.MathUtils.smoothstep(target.distanceTo(shuttle), .8, 2.5) : 1;
  const seam = Math.min(wrapRoad(turn), 1 - wrapRoad(turn));
  const joins = .32 + .68 * THREE.MathUtils.smoothstep(seam, 0, .018);
  const slip = THREE.MathUtils.clamp(curvature * .78, -.214, .214) * (.36 + .64 * near) * joins;
  return { heading, slip, slope: Math.atan2(after.y - before.y, Math.hypot(after.x - before.x, after.z - before.z)) };
}
