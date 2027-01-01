import { Group, InstancedMesh, InstancedBufferAttribute, Sphere } from 'three';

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

export function overviewBlocks(landmarks, districtVisibility) {
  const cells = new Map(), sources = new WeakSet();
  const blocks = new Group();
  blocks.name = 'overview-blocks';
  landmarks.updateWorldMatrix(true, true);
  landmarks.traverseVisible(mesh => {
    // Only the rigid parts marked by the city kit are safe. Window lights,
    // moving doors, cloth, foliage and imported artwork stay independent.
    if (!mesh.isInstancedMesh || mesh.userData.districtBatch !== .025 ||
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
    const key = [cell(m[12]),cell(m[14]),mesh.geometry.id,mesh.material.id,
      +mesh.castShadow,+mesh.receiveShadow,mesh.renderOrder].join('/');
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(mesh);
  });
  const bounds = new Sphere();
  for (const entries of cells.values()) {
    if (entries.length < 2) continue;
    const first = entries[0], count = entries.reduce((n,m) => n+m.count,0);
    const packed = new InstancedMesh(first.geometry, first.material, count);
    packed.instanceColor = new InstancedBufferAttribute(new Float32Array(count*3),3);
    packed.castShadow = first.castShadow;
    packed.receiveShadow = first.receiveShadow;
    packed.renderOrder = first.renderOrder;
    packed.boundingSphere = new Sphere();
    packed.raycast = skipPicking;
    const transforms = packed.instanceMatrix.array;
    let offset = 0;
    for (const mesh of entries) {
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
  landmarks.add(blocks);
  return {blocks,sources};
}
