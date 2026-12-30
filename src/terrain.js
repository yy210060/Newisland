import { shelfCover } from './tidal-shelves.js';
import { makeFishingPier } from './fishing-pier.js';
import { terraceArt } from './terrace-art.js';
import { mountainMaterial } from './land-materials.js';
import * as THREE from 'three';
import { waterEntry } from './beach.js';
import { forumTerrace } from './forum-terrace.js';
import { takeTerrain } from './terrain-start.js';
import { random, shore, elevation, ringCount, makeRing, terrainBuffers } from './terrain-shape.js';
export { random, shore, elevation, islandTopOutline, coastOutline } from './terrain-shape.js';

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
// Samplers and rendered grounds use exactly the same triangles. A scene
// still owns its transform, paving, materials and interior opening.
const terrainCache = new WeakMap();
function terrainData(island) {
  const {id,biome,profile,seed,radius,along,peak,height} = island;
  const shape = [id,biome,profile,seed,radius,along,peak,height].join('|');
  const entry = terrainCache.get(island);
  if (entry?.shape === shape) return entry;
  const geometry = buildGeometry(island);
  const data = { shape, geometry };
  terrainCache.set(island,data);
  geometry.addEventListener('dispose', () => {
    if (terrainCache.get(island) === data) terrainCache.delete(island);
  });
  return data;
}

// Return views into the existing render geometry, never a second mesh.
export function renderedSurface(island){
  const g=terrainCache.get(island)?.geometry;
  if(!g)return;
  const {position,normal,uv,color}=g.attributes;
  return {position:position.array,normal:normal.array,uv:uv.array,color:color.array,
    index:g.index.array,shoreCount:g.groups[0].count,tidalStart:g.userData.tidalStart};
}

function buildGeometry(island) {
  const data=takeTerrain(island) ?? terrainBuffers(island);
  const geometry = new THREE.BufferGeometry();
  for(const key of ['position','normal','uv','color']){
    geometry.setAttribute(key,new THREE.BufferAttribute(data[key],key==='uv'?2:3));
  }
  geometry.setIndex(new THREE.BufferAttribute(data.index,1));
  geometry.userData.tidalStart=data.tidalStart;
  geometry.addGroup(0,data.shoreCount,0);
  geometry.addGroup(data.shoreCount,data.index.length-data.shoreCount,1);
  return geometry;
}

export function makeTerrain(island) {
  const group = new THREE.Group();
  group.position.set(island.x, 0, island.z);
  const { geometry } = terrainData(island);
  const surface = island.biome === 'mountain' ? mountainMaterial(island.profile) : surfaceMaterial;
  const terrain = new THREE.Mesh(geometry, [surface, surface]);
  terrain.receiveShadow = true;
  if (island.id) terrain.userData.island = island.id;
  group.add(terrain);
  if (island.id === 'plaza') group.add(forumTerrace());
  if (island.id === 'harbor-island') group.add(makeFishingPier());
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
  environment: [.97, .32],
  indigenous: [.83, .56],
  'leisure-island': [.91, .38],
  observatory: [.87,.59],
  okinawa: [1.08, .65]
};
const armorForm = new THREE.DodecahedronGeometry(.5, 0);
const armorPaint = new THREE.MeshStandardMaterial({ roughness: .91 });

export function addShallows(group, island, material, level) {
  const [width, rock] = reefProfiles[island.id] ?? (island.biome === 'mountain' ? [.54, .83] : [.72, .49]);
  const inner = makeRing(island, 1.031, level);
  // The sloping beach goes under water before the decorative rim. Follow
  // the true swim line on each spoke, keeping the nearshore sheet unbroken.
  if (island.biome === 'beach') for (const point of inner) {
    const limit=waterEntry-1.26;
    if (point[2] > limit) {
      point[0] *= limit/point[2];
      point[2] = limit;
    }
  }
  const edge = makeRing(island, 1.47, level);
  // The observatory has a circular masonry quay instead of a natural shore.
  if (island.id === 'observatory') for (let i=0; i<ringCount; i++) {
    const a = i * Math.PI * 2 / ringCount;
    inner[i] = [11.55*Math.cos(a), level, 11.55*Math.sin(a)];
    edge[i] = [16*Math.cos(a), level, 16*Math.sin(a)];
  }
  const positions = [], uv = [], rockiness = [], indices = [];
  const steps = [0, .32, .66, 1];
  for (const [row, reach] of steps.entries()) {
    for (let i = 0; i < ringCount; i++) {
      const angle = i / ringCount * Math.PI * 2;
      const bay = .5 + .5 * Math.cos(angle * 3 + island.seed * .31);
      const bank = shelfCover(island.id ?? island.profile, i);
      const widthAt = width * (.57 + .12*bank + .46 * bay + .14 * Math.sin(angle * 5 + island.seed));
      const bedType = THREE.MathUtils.clamp(rock + bank * .41 + (bay - .5) * (island.biome === 'beach' ? .20 : .56), 0, 1);
      let t = reach * widthAt;
      // Keep the second strip at the wet-sand toe. Its shader can then
      // follow the slope without lifting the water farther out to sea.
      if (island.biome==='beach' && row===1 && inner[i][2]>3) {
        t=Math.min(t, (waterEntry+.22-inner[i][2])/(edge[i][2]-inner[i][2]));
      }
      positions.push(
        THREE.MathUtils.lerp(inner[i][0], edge[i][0], t), level + .016,
        THREE.MathUtils.lerp(inner[i][2], edge[i][2], t)
      );
      uv.push(reach, .09 + (t/widthAt) ** 1.35 * (2.5 + bedType * 1.48 - bay * .52 - bank * 1.36 * (1-reach)));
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
  const data = terrainData(island);
  const cached = data.sampler?.deref();
  if (cached) return cached;
  const { index, attributes: { position } } = data.geometry;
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
    // The intertidal details are decorative, outside the walking surface.
    if(i===data.geometry.userData.tidalStart)i=data.geometry.groups[1].start;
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
  const sample = (x,z) => {
    ray.origin.set(x,50,z);
    let top = -Infinity;
    for (const i of cells.get(key(cell(x),cell(z))) ?? []) {
      triangle(i);
      if (ray.intersectTriangle(a,b,c,false,hit)) top = Math.max(top,hit.y);
    }
    return top === -Infinity ? elevation(x,z,island) : top;
  };
  // Mountain height grids are temporary. Allow them to be reclaimed after
  // scenery placement even while the island remains part of the scene.
  if (typeof WeakRef === 'function') data.sampler = new WeakRef(sample);
  return sample;
}
