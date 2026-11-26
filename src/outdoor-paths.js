import * as THREE from 'three';
import { landmarkLots } from './architecture.js';
import { places } from './places.js';
import { shore } from './terrain.js';

const shells = new Set(['hospital', 'school', 'market', 'airport', 'housing', 'tower', 'office', 'fire', 'police']);
const margin = .34;
const gap = .04;

export function outdoorFootprints(island) {
  const result = places.filter(place => place.island === island.id && (shells.has(place.model) || /^village-(home|store|hall|workshop)$/.test(place.model)))
    .map(({ id, local: [x, z], size: [w, d] }) => [id, x, z, w, d]);
  if (landmarkLots[island.id]) result.push([island.id, ...landmarkLots[island.id]]);
  return result.map(([id, x, z, w, d]) => ({ id,
    minX: island.x + x - w / 2 - margin, maxX: island.x + x + w / 2 + margin,
    minZ: island.z + z - d / 2 - margin, maxZ: island.z + z + d / 2 + margin }));
}

export function distanceToFootway(x, z, a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = THREE.MathUtils.clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}

function insideRect(p, box) {
  return p.x > box.minX && p.x < box.maxX && p.z > box.minZ && p.z < box.maxZ;
}

function dryLand(p, island) {
  const x = p.x - island.x, z = (p.z - island.z) / island.along;
  return Math.hypot(x, z) < shore(Math.atan2(z, x), island.radius, island.seed) * .93;
}

function intersects(a, b, box) {
  let enter = 0, exit = 1;
  for (const axis of ['X', 'Z']) {
    const key = axis.toLowerCase();
    const delta = b[key] - a[key], lo = box['min' + axis], hi = box['max' + axis];
    if (Math.abs(delta) < .0001) { if (a[key] <= lo || a[key] >= hi) return false; continue; }
    const t = (lo - a[key]) / delta, u = (hi - a[key]) / delta;
    enter = Math.max(enter, Math.min(t, u));
    exit = Math.min(exit, Math.max(t, u));
  }
  return enter < exit - .0001 && exit > .013 && enter < .987;
}

function borderCorners(box, y) {
  return [[box.minX - gap, box.minZ - gap], [box.minX - gap, box.maxZ + gap],
    [box.maxX + gap, box.minZ - gap], [box.maxX + gap, box.maxZ + gap]]
    .map(([x, z]) => new THREE.Vector3(x, y, z));
}

export function outdoorRoute(island, footprints, start, end, entrance = null) {
  // The entrance anchor sits in the doorway setback. Other parts use the expanded wall footprint.
  const boxes = footprints.map(box => box.id === entrance
    ? { ...box, maxZ: box.maxZ - margin } : box);
  const blocked = (a, b) => boxes.some(box => intersects(a, b, box));
  if (!blocked(start, end)) return [start, end];
  const candidates = boxes.flatMap(box => borderCorners(box, 1.70))
    .filter(p => dryLand(p, island) && boxes.every(box => !insideRect(p, box)));
  const nodes = [start, end, ...candidates];
  const pending = new Set(nodes.map((_, index) => index));
  const costs = Array(nodes.length).fill(Infinity), previous = Array(nodes.length).fill(-1);
  costs[0] = 0;
  const probe = new THREE.Vector3();
  const reachable = (a, b) => !blocked(a, b) && [.2, .4, .6, .8].every(t => dryLand(probe.copy(a).lerp(b, t), island));
  while (pending.size) {
    const index = [...pending].reduce((a, b) => costs[a] < costs[b] ? a : b);
    if (index === 1 || !Number.isFinite(costs[index])) break;
    pending.delete(index);
    const a = nodes[index];
    for (const next of pending) {
      const b = nodes[next], distance = costs[index] + a.distanceTo(b);
      if (distance >= costs[next] || !reachable(a, b)) continue;
      costs[next] = distance;
      previous[next] = index;
    }
  }
  if (!Number.isFinite(costs[1])) return null;
  const path = [];
  for (let i = 1; i !== -1; i = previous[i]) path.unshift(nodes[i]);
  return path;
}

export function clearWaypoint(island, footprints, at) {
  const nearest = footprints.filter(box => insideRect(at, box));
  if (!nearest.length) return at;
  const candidates = nearest.flatMap(box => [new THREE.Vector3(box.minX - gap, at.y, at.z),
    new THREE.Vector3(box.maxX + gap, at.y, at.z), new THREE.Vector3(at.x, at.y, box.minZ - gap),
    new THREE.Vector3(at.x, at.y, box.maxZ + gap), ...borderCorners(box, at.y)])
    .filter(p => dryLand(p, island) && footprints.every(box => !insideRect(p, box)));
  candidates.sort((a, b) => a.distanceToSquared(at) - b.distanceToSquared(at));
  return candidates[0] ?? at;
}
