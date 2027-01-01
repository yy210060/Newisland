import { Group, Mesh, InstancedMesh, InstancedBufferAttribute, Sphere } from 'three';

import {packGroves} from './grove-blocks.js';
import {facadeGeometry,facadeLayer,facadeMaterial} from './facade-atlas.js';

// An orthographic overview has no local shadows. Pack the stationary, opaque
// district pieces in geographic cells so offscreen cells need no GPU upload.
// Keep the original scene graph for picking, lamps, room and close-up shots.
// Keep the central archipelago in one cell through ±88 while leaving
// the outer ranges separately cullable in a portrait overview.
const cellSize = 176;
const cell = value => Math.floor(value / cellSize + .5);
function skipPicking() {}

export function usesNativeFrustum(mesh) {
  return !Object.hasOwn(mesh,'intersectsFrustum') &&
    mesh.intersectsFrustum === InstancedMesh.prototype.intersectsFrustum;
}

export function overviewBlocks(landmarks, districtVisibility, mapped=false) {
  const cells = new Map(), sources = new WeakSet(), groves=[];
  const blocks = new Group();
  blocks.name = 'overview-blocks';
  landmarks.updateWorldMatrix(true, true);
  landmarks.traverseVisible(mesh => {
    // The six terraced entrances are static but also hold the walk rails.
    // Give them independent render copies, keeping the originals for hits.
    if(mapped && mesh.userData.staticTerrace && mesh.isMesh && !mesh.isInstancedMesh &&
       mesh.intersectsFrustum===Mesh.prototype.intersectsFrustum && mesh.frustumCulled){
      const copy=new Mesh(mesh.geometry,mesh.material);
      copy.matrixAutoUpdate=false;
      copy.matrix.copy(mesh.matrixWorld);
      copy.receiveShadow=mesh.receiveShadow;
      copy.renderOrder=mesh.renderOrder;
      copy.raycast=skipPicking;
      blocks.add(copy);
      mesh.intersectsFrustum=function(frustum){
        return !blocks.visible&&frustum.intersectsObject(this);
      };
      return;
    }
    // Only the two opt-in city kit layouts are supported. Fabric, signs,
    // moving doors, window lighting and imported artwork stay independent.
    const grove=mapped && mesh.userData.districtBatch===.55 && mesh.material?.userData?.groveFoliage;
    if (!mesh.isInstancedMesh || (!grove && mesh.userData.districtBatch !== .025) ||
        !mesh.instanceColor || !mesh.count || mesh.userData.sliding ||
        !mesh.frustumCulled || !mesh.boundingSphere || mesh.material.transparent) return;
    // An existing visibility hook can carry cutaway or animation state that
    // cannot be represented by one shared draw. Only our own culler is safe.
    if (!usesNativeFrustum(mesh) &&
        (!districtVisibility || mesh.intersectsFrustum !== districtVisibility)) return;
    const m = mesh.matrixWorld.elements;
    // Island and terrace placements are translations. Never approximate a
    // rotated, tilted, non-uniformly scaled or animated parent.
    if (m[0]!==1 || m[5]!==1 || m[10]!==1 || m[1] || m[2] || m[4] || m[6] || m[8] || m[9]) return;
    if(grove){
      groves.push(mesh);
      return;
    }
    const key = [cell(m[12]),cell(m[14]),mesh.geometry.id,facadeLayer(mesh.material)>=0?'facade':mesh.material.id,
      mapped?0:+mesh.castShadow,+mesh.receiveShadow,mesh.renderOrder].join('/');
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(mesh);
  });
  const bounds = new Sphere();
  for (const entries of cells.values()) {
    // Keep unwieldy single batches eligible for per-instance clipping.
    // Tiny standalone objects already have a tight local frustum test.
    if(entries.length===1){
      const m=entries[0];
      if(!mapped||m.count*(m.geometry.index??m.geometry.attributes.position).count<900)continue;
    }
    const first = entries[0], count = entries.reduce((n,m) => n+m.count,0);
    const layers=facadeLayer(first.material)>=0?new Uint8Array(count):null;
    const packed = layers ? new InstancedMesh(facadeGeometry(first.geometry,layers),facadeMaterial(),count)
      : new InstancedMesh(first.geometry,first.material,count);
    packed.instanceColor = new InstancedBufferAttribute(new Float32Array(count*3),3);
    packed.castShadow = !mapped && first.castShadow;
    packed.receiveShadow = first.receiveShadow;
    packed.renderOrder = first.renderOrder;
    packed.boundingSphere = new Sphere();
    packed.raycast = skipPicking;
    const transforms = packed.instanceMatrix.array;
    let offset = 0;
    for (const mesh of entries) {
      if(layers)layers.fill(facadeLayer(mesh.material),offset,offset+mesh.count);
      const m = mesh.matrixWorld.elements;
      transforms.set(mesh.instanceMatrix.array.subarray(0,mesh.count*16), offset*16);
      packed.instanceColor.array.set(mesh.instanceColor.array.subarray(0,mesh.count*3),offset*3);
      for (let i=offset*16; i<(offset+mesh.count)*16; i+=16) {
        transforms[i+12] += m[12];
        transforms[i+13] += m[13];
        transforms[i+14] += m[14];
      }
      packed.boundingSphere.union(bounds.copy(mesh.boundingSphere).applyMatrix4(mesh.matrixWorld));
      sources.add(mesh);
      offset+=mesh.count;
    }
    blocks.add(packed);
  }
  if(groves.length)packGroves(groves,blocks,sources);
  landmarks.add(blocks);
  blocks.updateWorldMatrix(true,true);
  return {blocks,sources};
}
