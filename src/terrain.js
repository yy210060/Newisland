import { hasRelief, relief } from './relief.js';
import { terraceArt } from './terrace-art.js';
import { terraces } from './terraces.js';
import { mountainMaterial } from './land-materials.js';
import { waterCourt } from './district-designs.js';
import * as THREE from 'three';
import { beachHeight, beachShore } from './beach.js';
import { mountainHeight } from './mountains.js';

const uplands=new Map(Object.values(terraces).map(t=>[t.island,t]));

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
const ringCount = 96;
const grains = new Uint8Array(128 * 128 * 4);
const grainSeed = random(6401);
for (let i = 0; i < grains.length; i += 4) {
  const x = i / 4 % 128, z = Math.floor(i / 512);
  const strata = Math.sin(x * Math.PI / 16 + Math.sin(z * Math.PI / 32) * 1.8)
    * Math.sin(z * Math.PI / 16 + Math.cos(x * Math.PI / 32));
  const shade = 231 + strata * 9 + (grainSeed() - .5) * 25;
  grains.set([shade, shade, shade, 255], i);
}
const groundDetail = new THREE.DataTexture(grains, 128, 128);
groundDetail.wrapS = groundDetail.wrapT = THREE.RepeatWrapping;
groundDetail.generateMipmaps = true;
groundDetail.minFilter = THREE.LinearMipmapLinearFilter;
groundDetail.magFilter = THREE.LinearFilter;
groundDetail.needsUpdate = true;
const surfaceMaterial = new THREE.MeshStandardMaterial({
  vertexColors: true, roughness: .96, side: THREE.DoubleSide, map: groundDetail
});
const moss = new THREE.Color('#799347');
const scree = new THREE.Color('#b8ab86');
const mountainRock = new THREE.Color('#8b8d7a');
const summitGrass = new THREE.Color('#9eaa72');

export function elevation(x, z, island) {
  const lift=relief(island.id,x,z);
  const t=uplands.get(island.id);
  if(t){
    // The crown slopes down to the quay behind the retaining wall.
    // Keep the street, bridge landings and front stair apron level.
    const [cx,cz,w,d]=t.lot;
    const lateral=Math.abs(x-cx)-w/2;
    const back=cz-d/2-z;
    const shoulder=island.id==='soochow'?1.45:.76;
    const fade=THREE.MathUtils.smoothstep(Math.max(lateral,back),-.5,shoulder);
    const front=THREE.MathUtils.smoothstep(z,cz+.12,cz+d/2-.28);
    return 1.65+lift+(t.rise-.06)*(1-fade)*(1-front);
  }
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
  return 1.65+lift;
}

function makeRing(island, scale, shift) {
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

export function makeTerrain(island) {
  const group = new THREE.Group();
  group.position.set(island.x, 0, island.z);
  const palette = (groundColors[island.biome] ?? groundColors.campus).map(code => new THREE.Color(code));
  const outline = topRing(island);
  const shoreRings = [
    [makeRing(island, 1.08, -.65), '#527f6e'],
    [makeRing(island, 1.01, .08), '#667a76'],
    [makeRing(island, .963, .52), '#7b817a'],
    [outline, '#a8a99c']
  ];
  if (island.biome === 'beach' || island.biome === 'mountain') {
    ['#527f6e', '#bda575', '#a49a76', '#aca38a'].forEach((color, i) => { shoreRings[i][1] = color; });
  }
  // Projecting coping, recessed shadow course and toe inside the shore
  // envelope. Keep the walking rim, bridge deck and natural shores unchanged.
  const quay = !['beach','mountain','village','okinawa'].includes(island.biome);
  if (quay) {
    const lip = (scale, drop) => outline.map(([x,y,z])=>[x*scale,y-drop,z*scale]);
    shoreRings.splice(2,1,
      [makeRing(island,.974,.38),'#777b70'],
      [lip(1.012,.44),'#827e74'],
      [lip(1.009,.30),'#564f43'],
      [lip(1.026,.24),'#a4967e'],
      [lip(1.026,.074),'#c5b699'],
      [lip(1.020,.022),'#ded1b2']);
  }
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
  for (const [ring, code] of shoreRings) {
    for (const [i, [x, y, z]] of ring.entries()) {
      tint.set(code).multiplyScalar(1 + .08 * Math.sin(x * .44 + z * .25));
      const up = quay && (ring === outline || code === '#ded1b2') ? island.radius*2.7 : 5;
      normal.set(x, up, z / island.along).normalize();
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
  const shoreCount = indices.length;
  const vertices = new Map();
  function topVertex([x, z]) {
    const key = Math.round(x * 1e5) + ':' + Math.round(z * 1e5);
    if (vertices.has(key)) return vertices.get(key);
    const wave = .5 + .5 * Math.sin(x * .21 + island.seed) * Math.cos(z * .31);
    tint.copy(palette[0]).lerp(palette[1], wave * .60).lerp(palette[2], (1 - wave) * .55);
    const y = elevation(x, z, island), r = .04;
    normal.set(elevation(x - r, z, island) - elevation(x + r, z, island),
      r * 2, elevation(x, z - r, island) - elevation(x, z + r, island)).normalize();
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
        const strata = .45 + .55 * Math.sin(y * 2.8 + x * .16 + z * .07) ** 2;
        const band = island.profile === 'tashan' ? strata : .32;
        tint.lerp(mountainRock, band * THREE.MathUtils.smoothstep(slope, .11, .36));
      }
    }
    if(hasRelief(island.id) && y>1.65){
      tint.lerp(moss,Math.min(.52,(y-1.65)*.62)).lerp(scree,Math.min(.75,(1-normal.y)*2));
    }
    const index = vertex(x, y, z, tint, normal, x / 9, z / 9);
    vertices.set(key, index);
    return index;
  }
  const coast = outline.map(([x, , z]) => new THREE.Vector2(x, z));
  const fine = hasRelief(island.id) || island.id === 'environment' || uplands.has(island.id) || island.biome === 'beach';
  const cell = island.biome === 'mountain' ? .84 : fine ? .5 : 1;
  for (const face of THREE.ShapeUtils.triangulateShape(coast, [])) {
    const tri = face.map(i => [coast[i].x, coast[i].y]);
    const xs = tri.map(p => p[0]), zs = tri.map(p => p[1]);
    for (let x = Math.floor(Math.min(...xs) / cell) * cell; x < Math.max(...xs); x += cell) {
      const span = clipAxis(clipAxis(tri, 0, x, 1), 0, x + cell, -1);
      if (span.length < 3) continue;
      for (let z = Math.floor(Math.min(...zs) / cell) * cell; z < Math.max(...zs); z += cell) {
        const slice = clipAxis(clipAxis(span, 1, z, 1), 1, z + cell, -1);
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
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(coords, 2));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.addGroup(0, shoreCount, 0);
  geometry.addGroup(shoreCount, indices.length - shoreCount, 1);
  const surface = island.biome === 'mountain' ? mountainMaterial(island.profile) : surfaceMaterial;
  const terrain = new THREE.Mesh(geometry, [surface, surface]);
  terrain.receiveShadow = true;
  if (island.id) terrain.userData.island = island.id;
  group.add(terrain);
  if(island.id==='civic-services-island')group.add(terraceArt({
    garden:true,lot:[1.25,-5.18,6.32,1.96],x:-.69,top:-3.34,bottom:-.72,width:1.62,
    rise:.48,steps:6,first:.62,last:3.59,runZ:-3.54,gap:1.24,
    wall:'#828878',cap:'#e8d7b5',rail:'#315863'
  }));
  return group;
}

export function setInteriorGroundOpening(ground, bounds) {
  if (!ground) return;
  const terrain = ground.children[0];
  let opening = terrain.userData.interiorOpening;
  if (!opening) {
    if (!bounds) return;
    const materials = terrain.material;
    if (materials[1] === surfaceMaterial) materials[1] = surfaceMaterial.clone();
    const top = materials[1];
    opening = { value: new THREE.Vector4() };
    terrain.userData.interiorOpening = opening;
    const compile = top.onBeforeCompile, key = top.customProgramCacheKey();
    top.customProgramCacheKey = () => key + ':interior-opening';
    top.onBeforeCompile = (shader, renderer) => {
      compile.call(top, shader, renderer);
      shader.uniforms.interiorOpening = opening;
      shader.vertexShader = 'varying vec2 openingXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\nopeningXZ = position.xz;');
      shader.fragmentShader = 'varying vec2 openingXZ;\nuniform vec4 interiorOpening;\n' +
        shader.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          if (all(greaterThan(openingXZ, interiorOpening.xy)) && all(lessThan(openingXZ, interiorOpening.zw))) discard;
        `);
    };
    top.needsUpdate = true;
  }
  opening.value.set(...(bounds ?? [1, 1, -1, -1]));
}

const reefProfiles = {
  'beach-island': [1.79, .13],
  'harbor-island': [1.25, .81],
  okinawa: [1.08, .65]
};
const armorForm = new THREE.DodecahedronGeometry(.5, 0);
const armorPaint = new THREE.MeshStandardMaterial({ roughness: .91 });

export function addShallows(group, island, material, level) {
  const [width, rock] = reefProfiles[island.id] ?? (island.biome === 'mountain' ? [.54, .83] : [.72, .49]);
  const inner = makeRing(island, .95, level);
  const edge = makeRing(island, 1.47, level);
  const positions = [], uv = [], rockiness = [], indices = [];
  const steps = [0, .32, .66, 1];
  for (const [row, reach] of steps.entries()) {
    for (let i = 0; i < ringCount; i++) {
      const angle = i / ringCount * Math.PI * 2;
      const bay = .5 + .5 * Math.cos(angle * 3 + island.seed * .31);
      const widthAt = width * (.57 + .46 * bay + .14 * Math.sin(angle * 5 + island.seed));
      const bedType = THREE.MathUtils.clamp(rock + (bay - .5) * (island.biome === 'beach' ? .20 : .56), 0, 1);
      const t = reach * widthAt;
      positions.push(
        THREE.MathUtils.lerp(inner[i][0], edge[i][0], t), level + .016,
        THREE.MathUtils.lerp(inner[i][2], edge[i][2], t)
      );
      uv.push(reach, .09 + reach ** 1.35 * (2.5 + bedType * 1.48 - bay * .52));
      rockiness.push(bedType);
      if (!row) continue;
      const a = (row - 1) * ringCount + i;
      const b = (row - 1) * ringCount + (i + 1) % ringCount;
      indices.push(a, b, a + ringCount, b, b + ringCount, a + ringCount);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setAttribute('rockiness', new THREE.Float32BufferAttribute(rockiness, 1));
  geometry.setIndex(indices);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'coastal-shallows';
  mesh.raycast = () => {};
  mesh.renderOrder = 1;
  group.add(mesh);
  if (island.id === 'harbor-island') {
    const rocks = new THREE.InstancedMesh(armorForm, armorPaint, 13);
    const rng = random(island.seed + 73);
    const form = new THREE.Object3D(), color = new THREE.Color();
    const foot = makeRing(island, 1.055, level);
    for (let i = 0; i < rocks.count; i++) {
      const [x, , z] = foot[46 + i * 2];
      form.position.set(x, level + rng() * .12, z);
      form.rotation.set(rng(), rng() * Math.PI, rng() * .5);
      form.scale.set(.34 + rng() * .24, .22 + rng() * .33, .33 + rng() * .24);
      form.updateMatrix();
      rocks.setMatrixAt(i, form.matrix);
      rocks.setColorAt(i, color.set('#92958a').multiplyScalar(.72 + rng() * .35));
    }
    rocks.name = 'harbor-shore-rocks';
    rocks.raycast = () => {};
    group.add(rocks);
  }
}

export function shorePoint(from, toward, scale = .84) {
  const a = Math.atan2((toward.z - from.z) / from.along, toward.x - from.x);
  const r = shore(a, from.radius, from.seed) * scale;
  return new THREE.Vector3(from.x + Math.cos(a) * r, 1.65, from.z + Math.sin(a) * r * from.along);
}

// Index the rendered surface in local XZ cells. Roads and props still sample
// the very same triangles, without a scene-wide raycast for every placement.
export function terrainSampler(island) {
  const { index, attributes: { position } } = makeTerrain(island).children[0].geometry;
  const cells = new Map();
  const cell = value => Math.floor(value / 2);
  const key = (x,z) => x + 65536 * z;
  const a = new THREE.Vector3(), b = a.clone(), c = a.clone(), hit = a.clone();
  const ray = new THREE.Ray(a.clone(), new THREE.Vector3(0,-1,0));
  function triangle(i) {
    a.fromBufferAttribute(position,index.getX(i));
    b.fromBufferAttribute(position,index.getX(i+1));
    c.fromBufferAttribute(position,index.getX(i+2));
  }
  for (let i=0; i<index.count; i+=3) {
    triangle(i);
    const right = cell(Math.max(a.x,b.x,c.x)), bottom = cell(Math.max(a.z,b.z,c.z));
    for (let x=cell(Math.min(a.x,b.x,c.x)); x<=right; x++) {
      for (let z=cell(Math.min(a.z,b.z,c.z)); z<=bottom; z++) {
        const id = key(x,z);
        if (!cells.has(id)) cells.set(id,[]);
        cells.get(id).push(i);
      }
    }
  }
  return (x,z) => {
    ray.origin.set(x,50,z);
    let top = -Infinity;
    for (const i of cells.get(key(cell(x),cell(z))) ?? []) {
      triangle(i);
      if (ray.intersectTriangle(a,b,c,false,hit)) top = Math.max(top,hit.y);
    }
    return top === -Infinity ? elevation(x,z,island) : top;
  };
}
