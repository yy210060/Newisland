import * as THREE from 'three';
import { airportIslandId, groundById, okinawa } from './islands.js';
import { okinawaRunway } from './okinawa.js';

const airport = groundById.get(airportIslandId);
export const airportRunway = { x: 0, z: -1.5, length: 17.3, width: 2.9, surface: 1.78 };

function runwayPoint(island, runway, x) {
  return new THREE.Vector3(island.x + runway.x + x, runway.surface + .13, island.z + runway.z);
}

export const airportGate = runwayPoint(airport, airportRunway, -5.5);
export const nahaGate = runwayPoint(okinawa, okinawaRunway, 4);
const takeoff = runwayPoint(airport, airportRunway, 6.5);
const approach = runwayPoint(okinawa, okinawaRunway, -12.7);
const high = new THREE.Vector3(-10, 24, -117);
const lift = new THREE.CubicBezierCurve3(takeoff, takeoff.clone().add(new THREE.Vector3(9, 0, 0)), new THREE.Vector3(-27, 25, -108), high);
const descend = new THREE.CubicBezierCurve3(high, new THREE.Vector3(2, 23, -140), approach.clone().add(new THREE.Vector3(-12, 0, 0)), approach);
const flightPath = new THREE.CurvePath();
for (const segment of [new THREE.LineCurve3(airportGate, takeoff), lift, descend, new THREE.LineCurve3(approach, nahaGate)]) flightPath.add(segment);
const segmentEnds = flightPath.getCurveLengths().map(length => length / flightPath.getLength());
const before = new THREE.Vector3(), after = new THREE.Vector3();

export function flightPosition(progress, returning, point, heading) {
  const t = returning ? 1 - progress : progress;
  point.copy(flightPath.getPoint(t));
  after.copy(flightPath.getPoint(Math.min(1, t + .0001)));
  before.copy(flightPath.getPoint(Math.max(0, t - .0001)));
  heading.copy(after).sub(before).normalize().multiplyScalar(returning ? -1 : 1);
  return t > segmentEnds[0] && t < segmentEnds[2];
}
