import * as THREE from 'three';
import { usesNaturalSurface } from './city-surfaces.js';
import { busStops, groundHeight, roadPosition } from './okinawa.js';
import { outdoorFootprints } from './outdoor-paths.js';
import { elevation, shore } from './terrain.js';
import { overlapsCorridor, streetLayout } from './street-layout.js';

const stonework = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, side: THREE.DoubleSide });
const tintedStone = new THREE.Color('#bcb4a4');
const mortar = new THREE.Color('#8d8576');
const gutter = new THREE.Color('#665f54');

export function buildStreetEdges(island, ground) {
  const { vehicle, protectedRoutes } = streetLayout(island);
  if (!vehicle) return;
  const coastTown = island.biome === 'okinawa';
  const entries = outdoorFootprints(island);
  const road = vehicle.line.map(([x, z]) => ({ x, z }));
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
  const stops = coastTown ? busStops.map(([turn]) => roadPosition(turn)) : [];
  const sections = [];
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
      // The passenger path meets the kerb ahead of the front axle.
      // Drop both kerbs through the boarding area, tapering out past it.
      let distance = 3;
      for (const stop of stops) distance = Math.min(distance, Math.hypot(x - stop.x, z - stop.z));
      const ramp = THREE.MathUtils.smoothstep(distance, 2.1, 2.95);
      const level = .014 + ramp * .112;
      if (!canBuild(x, z)) {
        previous = undefined;
        continue;
      }
      const surface = terrainY(x, z);
      const inner = terrainY(x-nx*.055,z-nz*.055), outer = terrainY(x+nx*.123,z+nz*.123);
      const row = [
        [x - nx * .055, inner + .013, z - nz * .055],
        [x, surface + .014, z],
        [x, surface + level, z],
        [x + nx * .105, surface + level, z + nz * .105],
        [x + nx * .123, outer - .025, z + nz * .123],
        [x - nx * .055, inner - .025, z - nz * .055]
      ];
      if (previous) {
        const outline = [previous[0], row[0], row[4], previous[4]].map(([x, , z]) => [x, z]);
        if (protectedRoutes.some(route => overlapsCorridor(outline, route))) {
          previous = row;
          continue;
        }
        sections.push([previous, row]);
      }
      previous = row;
    }
  }

  for (const line of traffic) for (const side of [-1, 1]) edge(line, side, vehicle.width / 2 + .075);

  // Match neighbouring segments across road bends and the closed-loop seam.
  // Drop the kerb on both sides of every real crossing, not just the bus stop.
  const key = row => Math.round(row[1][0]*10000)+','+Math.round(row[1][2]*10000);
  const starts = new Set(sections.map(([a])=>key(a)));
  const ends = new Set(sections.map(([,b])=>key(b)));
  const tips = [];
  for(const [a,b] of sections){
    if(!ends.has(key(a))) tips.push(a);
    if(!starts.has(key(b))) tips.push(b);
  }
  const rows = new Set(sections.flat());
  for (const row of rows) {
    const [x,,z] = row[1];
    let distance = 1.45;
    for (const tip of tips) distance = Math.min(distance,Math.hypot(x-tip[1][0],z-tip[1][2]));
    const grade=terrainY(x,z);
    // The wider fire-station crossing leaves short kerb runs. Keep the crown
    // between its two drops without shortening the port bus boarding aprons.
    const rise=THREE.MathUtils.lerp(.019,row[2][1]-grade,THREE.MathUtils.smoothstep(distance,0,coastTown?1.45:.66));
    for(const p of [row[2],row[3]]) p[1]=terrainY(p[0],p[2])+rise;
  }
  function cap(row) {
    // Close the exposed return down to the paving without a vertical lip
    // across the pedestrian path.
    addQuad(row[1],row[2],row[3],row[4],mortar,.82);
    addQuad(row[5],row[0],row[1],row[4],gutter,.80);
  }
  for (const [a,b] of sections) {
    const [x,,z]=b[1];
    const shade=.92+.08*Math.sin((x*.71+z)*4.7);
    addQuad(a[5],b[5],b[0],a[0],mortar,.73);
    addQuad(a[0],b[0],b[1],a[1],gutter,.92);
    addQuad(a[1],b[1],b[2],a[2],mortar,shade);
    addQuad(a[2],b[2],b[3],a[3],tintedStone,shade);
    addQuad(a[3],b[3],b[4],a[4],mortar,shade*.91);
    if (!ends.has(key(a))) cap(a);
    if (!starts.has(key(b))) cap(b);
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
