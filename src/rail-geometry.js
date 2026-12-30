import { transitPace } from './transit-pace.js';
import * as THREE from 'three';
import { islandById, planScale } from './islands.js';
import { dwell, lap, stations } from './rail-data.js';
import { shorePoint } from './terrain.js';

const turnRadians = Math.PI * 2;
export { lap };
export const tunnel = { start: .913, end: .950, halfWidth: 1.42, spring: 1.28, height: 2.47 };
export const railChannel = { center: .650, deckHalf: .008, rampHalf: .026, rise: 2.12 };

export function railPoint(turn, result = new THREE.Vector3()) {
  const a = turn * turnRadians;
  const distance = Math.abs(((turn % 1) + 1) % 1 - railChannel.center);
  const lift = 1 - THREE.MathUtils.smoothstep(distance, railChannel.deckHalf, railChannel.rampHalf);
  return result.set((1 + 51.5 * Math.cos(a) + 3 * Math.sin(a * 2))*planScale, .84 + railChannel.rise * lift, (6 + 77 * Math.sin(a))*planScale);
}

export function railFrame(turn) {
  const position = railPoint(turn);
  const forward = railPoint(turn + .0001).sub(railPoint(turn - .0001)).normalize();
  return { position, forward, normal: new THREE.Vector3(forward.z, 0, -forward.x).normalize() };
}

export function trainState(seconds) {
  const current = ((seconds % lap) + lap) % lap;
  const index = stations.findLastIndex(station => current >= station.arrival);
  const a = stations[index], b = stations[(index + 1) % stations.length];
  const elapsed = current - a.arrival;
  const span = (b.turn - a.turn + 1) % 1;
  const progress = THREE.MathUtils.clamp((elapsed - dwell) / a.travel, 0, 1);
  return { stopped: elapsed < dwell, station: a, next: b, turn: (a.turn + span * transitPace(progress)) % 1 };
}

export const stationWalkwayWidth = 2.2;
export const stationWalkwayClearance = stationWalkwayWidth - .30;
export const stationFeederHalf = .87;

export function stationAccess(station) {
  const { position, forward } = railFrame(station.turn);
  const island = islandById.get(station.island);
  const inward = new THREE.Vector3(island.x - position.x, 0, island.z - position.z).normalize();
  const platform = position.clone().addScaledVector(inward, 2).setY(1.17);
  const shore = shorePoint(island, platform, .82);
  const landing = platform.clone().addScaledVector(inward, .85);
  return { position, forward, platform, shore, landing };
}

// Both the gate panels and the passengers use the door closest to
// the platform centre. The stop can be offset on a bend.
export function boardingDoor(z) {
  return z + (z < 0 ? .68 : -.68);
}

const gates = new WeakMap();
export function stationGate(station) {
  if (gates.has(station)) return gates.get(station);
  const {platform,position,forward,shore,landing} = stationAccess(station);
  const right = new THREE.Vector3(forward.z,0,-forward.x).normalize();
  const sign = Math.sign(right.dot(shore.clone().sub(platform))) || 1;
  const along = forward.clone().multiplyScalar(sign);
  right.multiplyScalar(sign);
  const door = boardingDoor(position.clone().sub(platform).dot(along));
  const at = (x,z) => platform.clone().addScaledVector(right,x).addScaledVector(along,z);
  const gate = {shore,landing,wait:[at(-.32,-1.12),at(-.32,1.12)],
    crossing:[platform,at(-.58,door),at(-1.04,door)]};
  gates.set(station,gate);
  return gate;
}

// The north edge of Childhood station's walk meets the West Bay lift.
// The feeder runs due south. Project its edge back to the inclined centre
// line for the height, preserving the join when the walk changes width.
export function stationFeeder(shore, landing, offset = 0) {
  const dx = shore.x - landing.x, dz = shore.z - landing.z;
  const run = Math.hypot(dx, dz), side = stationWalkwayWidth / 2;
  const t = (2.1 + offset - side * dz / run) / dx;
  const seam = landing.clone().lerp(shore, t);
  seam.x += side * dz / run;
  seam.z -= side * dx / run;
  return seam;
}
