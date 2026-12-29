import {appendTidalShelves} from './tidal-shelves.js';
import { hasRelief, relief } from './relief.js';
import { terraces, terraceBase } from './terraces.js';
import { terraceGrades } from './terrace-grade.js';
import { waterCourt } from './district-designs.js';
import * as THREE from 'three';
import { beachHeight, beachShore } from './beach.js';
import { mountainHeight } from './mountains.js';
import { buildQuay } from './quay.js';
import { appendForumGround, forumDrop, forumOpening } from './forum-terrace.js';

const uplands = terraceGrades(terraces);

export function random(seed) {
  return () => {
    seed |= 0;
    seed = seed + 0x6D2B79F5 | 0;
    let n = Math.imul(seed ^ seed >>> 15, 1 | seed);
    n = n + Math.imul(n ^ n >>> 7, 61 | n) ^ n;
    return ((n ^ n >>> 14) >>> 0) / 4294967296;
  };
}

export function shore(angle, radius, seed) {
  return radius * (1 + Math.sin(angle * 3 + seed) * .14 + Math.cos(angle * 5 + seed * .3) * .085 + Math.sin(angle * 8 + seed * .16) * .048);
}

const groundColors = {
  village: ['#dfcfaa', '#d3c09b', '#b59c78', '#998a68'],
  beach: ['#d8bd79', '#dbc984', '#c9ae76'], 'harbor-outpost': ['#94af76', '#a2b486', '#7e9c73'],
  campus: ['#89a963', '#92ac67', '#819f61'], gender: ['#89ae75', '#91b279', '#82a36c'],
  justice: ['#8da577', '#98aa80', '#829b71'], harbor: ['#90b576', '#a7c080', '#679568'],
  access: ['#95b78c', '#b0cb95', '#6f9c83'], childhood: ['#a4c87b', '#bfce83', '#79a263'],
  voice: ['#a8c07d', '#bacb83', '#7c9f63'], labor: ['#9bad75', '#b5bd80', '#76905d'],
  indigenous: ['#799f67', '#8bb77b', '#517a50'], housing: ['#9fbc7c', '#a9c687', '#80a36d'],
  environment: ['#78ae7c', '#9ac491', '#528f67'], mountain: ['#4b7a64', '#648d71', '#456e59'],
  plaza: ['#aebd85', '#b7c995', '#8da67b'], okinawa: ['#9ab488', '#83a873', '#729874']
};
export const ringCount = 96;
const moss = new THREE.Color('#799347');
const scree = new THREE.Color('#b8ab86');
const mountainRock = new THREE.Color('#8b8d7a');
const summitGrass = new THREE.Color('#9da45c');
const alpinePalettes = {
  qixing: ['#567352','#748951','#3c6551'],
  shamao: ['#356649','#558140','#214f4a'],
  hehuan: ['#86994f','#b7a465','#627f43'],
  tashan: ['#315940','#517955','#34544c']
};

export function elevation(x, z, island) {
  let lift = relief(island.id,x,z);
  const grades = uplands.get(island.id);
  if (grades) for (const grade of grades) lift = grade(x,z,lift);
  if (island.id === 'plaza') lift -= forumDrop(x,z);
  if (island.biome === 'beach') return beachHeight(z);
  if (island.id === 'environment') {
    const [cx, cz, w, d] = waterCourt;
    const edge = Math.max(Math.abs(x - cx) / (w / 2), Math.abs(z - cz) / (d / 2));
    return 1.65 + lift - .34 * (1 - THREE.MathUtils.smoothstep(edge, .56, 1));
  }
  if (island.biome === 'okinawa') {
    const ripple = Math.sin(x * .36 + island.seed) * Math.cos(z * .29) * .28;
    const radius = Math.hypot((x + 8) / 22, (z + 15) / 16);
    const crown = .30;
    const slope = radius < crown ? (radius / crown) ** 2 * (2 * crown - radius) : radius;
    const ridge = Math.max(0, 1 - slope);
    return 1.56 + ripple * .45 + 9 * ridge ** 1.5;
  }
  if (island.biome === 'mountain') {
    const radius = shore(Math.atan2(z / island.along, x), island.radius, island.seed);
    return mountainHeight(x, z, island, radius);
  }
  return terraceBase + lift;
}

export function makeRing(island, scale, shift) {
  return Array.from({ length: ringCount }, (_, i) => {
    const a = i / ringCount * Math.PI * 2;
    const r = shore(a, island.radius, island.seed) * scale;
    const x = Math.cos(a) * r;
    let z = Math.sin(a) * r * island.along;
    let y = shift === null ? elevation(x, z, island) : shift + Math.sin(a * 6 + island.seed) * .13;
    if (island.biome === 'beach' && z > 0) {
      z = beachShore(z, x, scale);
      y = shift === null ? beachHeight(z) : Math.min(y, beachHeight(z) - .1);
    }
    return [x, y, z];
  });
}

const topRing = island => makeRing(island, .925, null);

export function islandTopOutline(island) {
  return topRing(island).map(([x, y, z]) => new THREE.Vector3(island.x + x, y, island.z + z));
}

export function coastOutline(island) {
  return [...islandTopOutline(island),
    ...makeRing(island, 1.045, -.42).map(([x, y, z]) => new THREE.Vector3(island.x + x, y, island.z + z))];
}

// Clip the coastline triangulation into square cells. Only the clipped edge
// polygons have non-grid edges; paving coordinates stay continuous in X/Z.
function clipAxis(polygon, axis, bound, sign) {
  const clipped = [];
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i], b = polygon[(i + 1) % polygon.length];
    const aIn = sign * (a[axis] - bound) >= 0;
    const bIn = sign * (b[axis] - bound) >= 0;
    if (aIn) clipped.push(a);
    if (aIn !== bIn) {
      const other = 1 - axis;
      const edge = [];
      edge[axis] = bound;
      edge[other] = THREE.MathUtils.lerp(a[other], b[other], (bound - a[axis]) / (b[axis] - a[axis]));
      clipped.push(edge);
    }
  }
  return clipped;
}

export function terrainBuffers(island) {
  const palette = (alpinePalettes[island.profile] ?? groundColors[island.biome] ?? groundColors.campus).map(code => new THREE.Color(code));
  const outline = topRing(island);
  const fine = hasRelief(island.id) || island.id === 'environment' || uplands.has(island.id) || island.biome === 'beach';
  const cell = island.biome === 'mountain' ? .84 : fine ? .5 : 1;
  const positions = [], colors = [], normals = [], coords = [], indices = [];
  const tint = new THREE.Color();
  const normal = new THREE.Vector3();
  function vertex(x, y, z, color, direction, u = 0, v = 0) {
    const index = positions.length / 3;
    positions.push(x, y, z);
    colors.push(color.r, color.g, color.b);
    normals.push(direction.x, direction.y, direction.z);
    coords.push(u, v);
    return index;
  }
  const foot = makeRing(island, 1.08, -.65), tide = makeRing(island, 1.01, .08);
  if (!['beach', 'mountain', 'village', 'okinawa'].includes(island.biome)) {
    buildQuay({ outline, foot, tide, cell, biome: island.biome,
      height: (x, z) => elevation(x, z, island) }, vertex, indices);
  } else {
    const shoreRings = [foot, tide, makeRing(island, .963, .52), outline];
    const tones = island.biome === 'beach' || island.biome === 'mountain'
      ? ['#527f6e', '#bda575', '#a49a76', '#aca38a']
      : ['#527f6e', '#667a76', '#7b817a', '#a8a99c'];
    for (const [row, ring] of shoreRings.entries()) {
      for (const [i, [x, y, z]] of ring.entries()) {
        tint.set(tones[row]).multiplyScalar(1 + .08 * Math.sin(x * .44 + z * .25));
        if (island.biome === 'mountain') {
          // The flared shore is shallow, especially along the longer axis.
          // Take the normal from its actual neighbours to avoid a dark band.
          const prev=ring[(i+ringCount-1)%ringCount], next=ring[(i+1)%ringCount];
          const a=shoreRings[Math.max(0,row-1)][i], b=shoreRings[Math.min(3,row+1)][i];
          const dx=next[0]-prev[0], dy=next[1]-prev[1], dz=next[2]-prev[2];
          const nx=b[0]-a[0], ny=b[1]-a[1], nz=b[2]-a[2];
          normal.set(ny*dz-nz*dy,nz*dx-nx*dz,nx*dy-ny*dx).normalize();
          if (row===3) normal.set(0,1,0);
        } else normal.set(x, 5, z / island.along).normalize();
        vertex(x, y, z, tint, normal, i * Math.PI * 2 / ringCount * island.radius / 8, y / 2);
      }
    }
    for (let row = 0; row < shoreRings.length - 1; row++) {
      for (let i = 0; i < ringCount; i++) {
        const j = (i + 1) % ringCount;
        const a = row * ringCount + i, b = row * ringCount + j;
        const c = a + ringCount, d = b + ringCount;
        indices.push(a, c, b, b, c, d);
      }
    }
  }
  const tidalStart = indices.length;
  appendTidalShelves(island.id ?? island.profile,foot,tide,random(island.seed+1061),vertex,indices);
  const shoreCount = indices.length;
  const vertices = new Map();
  function topVertex([x, z]) {
    const key = Math.round(x * 1e5) + ':' + Math.round(z * 1e5);
    const cached = vertices.get(key);
    if (cached !== undefined) return cached;
    const wave = .5 + .5 * Math.sin(x * .21 + island.seed) * Math.cos(z * .31);
    tint.copy(palette[0]).lerp(palette[1], wave * .60).lerp(palette[2], (1 - wave) * .55);
    const y = elevation(x, z, island), r = island.biome === 'mountain' ? .23 : .04;
    const left=elevation(x-r,z,island), right=elevation(x+r,z,island);
    const back=elevation(x,z-r,island), front=elevation(x,z+r,island);
    normal.set(left-right,r*2,back-front).normalize();
    if (island.biome === 'mountain') {
      const relativeHeight = (y - island.height) / island.peak;
      const slope = 1 - normal.y;
      const patch = Math.sin(x*.96 + Math.cos(z*.72) + island.seed) * Math.sin(z*.67 + y*.54);
      tint.lerp(moss, .36 * THREE.MathUtils.smoothstep(patch, -.38, .90) * normal.y);
      tint.lerp(scree, .31 * THREE.MathUtils.smoothstep(slope, .13, .54) * (1 - patch));
      if (island.profile === 'hehuan') {
        tint.lerp(summitGrass, .43 + .48 * THREE.MathUtils.smoothstep(relativeHeight, .22, .78));
        tint.lerp(mountainRock, .42 * THREE.MathUtils.smoothstep(slope, .12, .53));
      } else {
        const band = island.profile === 'tashan' ? .62 : .32;
        tint.lerp(mountainRock, band * THREE.MathUtils.smoothstep(slope, .11, .36));
      }
      // Shade concave cuts with the same samples used to derive the normal.
      const hollow = (left+right+back+front-4*y)*normal.y;
      tint.multiplyScalar(1-THREE.MathUtils.clamp(hollow*1.85, -.106,.27));
    }
    if(hasRelief(island.id) && y>1.65){
      tint.lerp(moss,Math.min(.52,(y-1.65)*.62)).lerp(scree,Math.min(.75,(1-normal.y)*2));
    }
    const index = vertex(x, y, z, tint, normal, x / 9, z / 9);
    vertices.set(key, index);
    return index;
  }
  const coast = outline.map(([x, , z]) => new THREE.Vector2(x, z));
  const forum = island.id === 'plaza';
  const holes = forum ? [forumOpening()] : [];
  const boundary = forum ? coast.concat(holes[0]) : coast;
  for (const face of THREE.ShapeUtils.triangulateShape(coast, holes)) {
    const tri = face.map(i => [boundary[i].x, boundary[i].y]);
    const xs = tri.map(p => p[0]), zs = tri.map(p => p[1]);
    const maxX = Math.max(...xs), maxZ = Math.max(...zs);
    // Keep the original grid origin and increments, including .84 mountain
    // cells. A thin diagonal triangle spans only a few rows in each column.
    const rows = [];
    for (let z = Math.floor(Math.min(...zs) / cell) * cell; z < maxZ; z += cell) rows.push(z);
    for (let x = Math.floor(Math.min(...xs) / cell) * cell; x < maxX; x += cell) {
      const span = clipAxis(clipAxis(tri, 0, x, 1), 0, x + cell, -1);
      if (span.length < 3) continue;
      let low = Infinity, high = -Infinity;
      for (const p of span) {
        low = Math.min(low, p[1]);
        high = Math.max(high, p[1]);
      }
      const start = Math.max(0, Math.floor((low - rows[0]) / cell) - 1);
      for (let row = start; row < rows.length && rows[row] < high; row++) {
        const z = rows[row];
        if (z + cell <= low) continue;
        const lower = z <= low ? span : clipAxis(span, 1, z, 1);
        const slice = z + cell >= high ? lower : clipAxis(lower, 1, z + cell, -1);
        for (let i = 1; i < slice.length - 1; i++) {
          const [a, b, c] = [slice[0], slice[i], slice[i + 1]];
          const cross = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
          if (Math.abs(cross) < 1e-8) continue;
          const ix = topVertex(a), iy = topVertex(b), iz = topVertex(c);
          if (ix === iy || iy === iz || ix === iz) continue;
          if (cross > 0) indices.push(ix, iy, iz);
          else indices.push(ix, iz, iy);
        }
      }
    }
  }
  if (forum) appendForumGround(topVertex, indices);
  // Match Three's primitive restart threshold, even on large landforms.
  const Index=indices.some(n=>n>=65535)?Uint32Array:Uint16Array;
  return {position:new Float32Array(positions),normal:new Float32Array(normals),
    uv:new Float32Array(coords),color:new Float32Array(colors),index:new Index(indices),
    tidalStart,shoreCount};
}
