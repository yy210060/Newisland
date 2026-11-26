import * as THREE from 'three';
import { usesNaturalSurface } from './city-surfaces.js';
import { groundHeight, roadPosition, shopStop } from './okinawa.js';
import { outdoorFootprints } from './outdoor-paths.js';
import { elevation, shore } from './terrain.js';
import { forecourts } from './streetscape-plan.js';
import { overlapsCorridor, streetLayout } from './street-layout.js';

const stonework = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide });
const tintedStone = new THREE.Color('#bcb4a4');
const mortar = new THREE.Color('#8d8576');
const gutter = new THREE.Color('#665f54');
const tactile = new THREE.Color('#bb9660');

export function buildStreetEdges(island, ground) {
  const { vehicle, protectedRoutes } = streetLayout(island);
  if (!vehicle && island.id !== 'disability') return;
  const coastTown = island.biome === 'okinawa';
  const entries = outdoorFootprints(island);
  const road = vehicle?.line.map(([x, z]) => ({ x, z })) ?? [];
  const traffic = road.slice(1).map((end, index) => [road[index], end]);
  const roadwayJoints = new Map();
  for (const [a, b] of traffic) {
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    for (const key of [a, b]) {
      const sum = roadwayJoints.get(key) ?? new THREE.Vector2();
      sum.add(new THREE.Vector2(-dz / length, dx / length));
      roadwayJoints.set(key, sum);
    }
  }
  if (coastTown) {
    const beginning = roadwayJoints.get(traffic[0][0]), end = roadwayJoints.get(traffic.at(-1)[1]);
    beginning.add(end);
    end.copy(beginning);
  }
  for (const normal of roadwayJoints.values()) normal.normalize();
  const stop = coastTown ? roadPosition(shopStop) : undefined;
  const court = forecourts[island.id];
  const terrainY = coastTown ? groundHeight : (x, z) => elevation(x, z, island);
  const positions = [], colors = [], indices = [];

  function isLand(x, z) {
    const scaled = z / island.along;
    return Math.hypot(x, scaled) < .917 * shore(Math.atan2(scaled, x), island.radius, island.seed);
  }
  function canBuild(x, z) {
    return isLand(x, z) && !usesNaturalSurface(island, x, z) && !entries.some(box =>
      x + island.x > box.minX && x + island.x < box.maxX && z + island.z > box.minZ && z + island.z < box.maxZ);
  }
  function addQuad(a, b, c, d, paint, shade) {
    const first = positions.length / 3;
    for (const vertex of [a, b, c, d]) {
      positions.push(...vertex);
      colors.push(paint.r * shade, paint.g * shade, paint.b * shade);
    }
    indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  function edge(line, side, offset) {
    const [a, b] = line;
    const dx = b.x - a.x, dz = b.z - a.z, length = Math.hypot(dx, dz);
    if (length < .075) return;
    const startNormal = roadwayJoints.get(a);
    const endNormal = roadwayJoints.get(b);
    const pieces = Math.ceil(length / .43);
    let previous;
    for (let i = 0; i <= pieces; i++) {
      const t = i / pieces;
      const nx = THREE.MathUtils.lerp(startNormal.x, endNormal.x, t) * side;
      const nz = THREE.MathUtils.lerp(startNormal.y, endNormal.y, t) * side;
      const x = a.x + dx * t + nx * offset, z = a.z + dz * t + nz * offset;
      const ramp = stop ? THREE.MathUtils.smoothstep(Math.hypot(x - stop.x, z - stop.z), 1.28, 1.92) : 1;
      const level = .014 + ramp * .112;
      if (!canBuild(x, z)) {
        previous = undefined;
        continue;
      }
      const surface = terrainY(x, z);
      const row = [
        [x - nx * .055, surface + .013, z - nz * .055],
        [x, surface + .014, z],
        [x, surface + level, z],
        [x + nx * .105, surface + level, z + nz * .105],
        [x + nx * .123, surface - .025, z + nz * .123]
      ];
      if (previous) {
        const outline = [previous[0], row[0], row[4], previous[4]].map(([x, , z]) => [x, z]);
        if (protectedRoutes.some(route => overlapsCorridor(outline, route))) {
          previous = row;
          continue;
        }
        const shade = .92 + (.08 * Math.sin((x * .71 + z) * 4.7));
        addQuad(previous[0], row[0], row[1], previous[1], gutter, .92);
        addQuad(previous[1], row[1], row[2], previous[2], mortar, shade);
        addQuad(previous[2], row[2], row[3], previous[3], tintedStone, shade);
        addQuad(previous[3], row[3], row[4], previous[4], mortar, shade * .91);
      }
      previous = row;
    }
  }

  for (const line of traffic) for (const side of [-1, 1]) edge(line, side, vehicle.width / 2 + .075);

  if (island.id === 'disability') {
    const [cx, cz, , depth] = court;
    const z = cz + depth / 2 - .24;
    for (let row = -1; row <= 1; row++) for (let i = -10; i <= 10; i++) {
      const x = cx + i * .105, pz = z + row * .080;
      if (!canBuild(x, pz)) continue;
      const y = terrainY(x, pz);
      const a = [x - .029, y + .007, pz - .028], b = [x + .029, y + .007, pz - .028];
      const c = [x + .029, y + .007, pz + .028], d = [x - .029, y + .007, pz + .028];
      const top = ([px, , pz0]) => [x + (px - x) * .64, y + .022, pz + (pz0 - pz) * .64];
      const [e, f, g, h] = [a, b, c, d].map(top);
      addQuad(a, b, f, e, tactile, .76);
      addQuad(b, c, g, f, tactile, .83);
      addQuad(c, d, h, g, tactile, .81);
      addQuad(d, a, e, h, tactile, .86);
      addQuad(e, f, g, h, tactile, 1);
    }
  }

  if (!indices.length) return;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, stonework);
  mesh.name = 'street-edging';
  mesh.raycast = () => {};
  mesh.receiveShadow = true;
  mesh.castShadow = Boolean(vehicle);
  ground.add(mesh);
  return mesh;
}
