import {Box3, BoxGeometry, FrontSide, Matrix4, Vector3} from 'three';

// A three-degree cone around the current orthographic view fits within
// this component-wise interval. Shrink blockers to exclude shared planes,
// touching silhouettes and depth-buffer / Float32 rounding at map scale.
const drift = 2*Math.sin(Math.PI/120);
// At the default portrait scale a quarter pixel spans about .16 units.
// Reserve that much space inside silhouettes and keep thin window frames:
// subpixel sample coverage can differ even for analytically covered rays.
const inset = .16;
const frameWidth = .06;
const depthBias = .001;
const standard = new BoxGeometry();

// The facade atlas and topView share the kit's vertices but use anonymous
// BufferGeometry wrappers. Validate the actual corners AND triangle winding.
// A rounded block, partial wall or another omitted face cannot seal a ray.
function solidUnitBox(geometry, above) {
  const {position} = geometry.attributes, index = geometry.index;
  const openBase = index?.count === 30;
  if (!index || position.count !== 24 || (openBase ? !above : index.count !== 36) ||
      geometry.drawRange.start !== 0 || geometry.drawRange.count < index.count) return false;
  const original = standard.attributes.position.array;
  for (let i = 0; i < 24; i++) {
    if (position.getX(i) !== original[3*i] || position.getY(i) !== original[3*i+1] ||
        position.getZ(i) !== original[3*i+2]) return false;
  }
  // BoxGeometry emits the -Y pair at index offsets 18 through 23.
  for (let i = 0; i < index.count; i++) {
    if (index.getX(i) !== standard.index.array[openBase && i >= 18 ? i+6 : i]) return false;
  }
  return true;
}

function rigid(mesh) {
  const m = mesh.material, data = mesh.userData;
  return mesh.visible && mesh.isInstancedMesh && !mesh.morphTexture &&
    !mesh.geometry.morphAttributes.position && !data.sliding && !data.nightLight &&
    (data.districtBatch == null || data.districtBatch === .025) &&
    (m.isMeshBasicMaterial || m.isMeshStandardMaterial) && m.visible &&
    m.side === FrontSide && !m.transparent && m.opacity === 1 && !m.transmission && !m.metalness &&
    !m.wireframe && !m.alphaTest && !m.alphaHash && !m.clippingPlanes?.length &&
    !m.displacementMap && !m.polygonOffset && m.depthTest && m.depthWrite && m.colorWrite;
}

function thin(m,k) {
  return m[k]**2+m[k+1]**2+m[k+2]**2 < frameWidth**2;
}

function upright(m) {
  return m[0]>0 && m[5]>0 && m[10]>0 && m[1]===0 && m[2]===0 &&
    m[4]===0 && m[6]===0 && m[8]===0 && m[9]===0;
}

// Reflect the three axes toward the eye. For a point in the target, the
// ray must enter each slab before leaving BOTH other slabs. Compare extrema
// on distinct axes only: a thin wall need not contain the target in depth.
// A direction interval straddling zero needs clearance in both directions.
function covered(boxes, target, wall, slow, fast, reverse) {
  let enter0, enter1, enter2, exit0, exit1, exit2;
  for (let k = 0; k < 3; k++) {
    const lower = boxes[wall+2*k] - boxes[target+2*k] + inset;
    const upper = boxes[wall+2*k+1] - boxes[target+2*k+1] - inset;
    if (upper <= 0 || (slow[k] === 0 && lower >= 0)) return false;
    const enter = lower > 0 ? lower*slow[k] : 0;
    const exit = Math.min(upper*fast[k], reverse[k] ? -lower*reverse[k] : Infinity);
    if (k === 0) { enter0=enter; exit0=exit; }
    else if (k === 1) { enter1=enter; exit1=exit; }
    else { enter2=enter; exit2=exit; }
  }
  return enter0 < Math.min(exit1,exit2) && enter1 < Math.min(exit0,exit2) &&
    enter2 < Math.min(exit0,exit1);
}

// Index each target once, by its projected centre. Hash collisions only add
// candidates. The final test always uses the complete world-space bounds.
function bucket(x,y,mask) {
  return (Math.imul(x,73856093) ^ Math.imul(y,19349663)) & mask;
}

export function* occludedInstances(batches,direction,nearest=Infinity) {
  const count = batches.reduce((n,mesh) => n+mesh.count,0);
  const hidden = new Uint8Array(count), masks = new Map();
  let offset = 0;
  for (const mesh of batches) {
    masks.set(mesh,hidden.subarray(offset,offset+mesh.count));
    offset += mesh.count;
  }
  const length = direction.length();
  if (!count || !(length > 0) || !Number.isFinite(length)) return masks;
  const axis = [0,1,2].sort((a,b) => Math.abs(direction.getComponent(b))-Math.abs(direction.getComponent(a)));
  const signs = axis.map(i => direction.getComponent(i) < 0 ? -1 : 1);
  const speed = axis.map(i => Math.abs(direction.getComponent(i))/length);
  const slow = speed.map(d => d > drift ? 1/(d-drift) : 0);
  const fast = speed.map(d => 1/(d+drift));
  const reverse = speed.map(d => d < drift ? 1/(drift-d) : 0);
  // Project onto the two minor axes at depth zero. Dividing only by the
  // largest component also covers vertical and axis-aligned cameras.
  const sx = speed[1]/speed[0], sy = speed[2]/speed[0];
  const heads = new Uint32Array(2**Math.ceil(Math.log2(count*2))), mask = heads.length-1;
  const next = new Uint32Array(count), walls = new Uint32Array(count);
  const boxes = new Float64Array(count*6);
  const matrix = new Matrix4(), local = new Box3(), center = new Vector3(), half = new Vector3();
  let id = 0, wallCount = 0;
  for (const mesh of batches) {
    if (!rigid(mesh)) { id += mesh.count; continue; }
    const geometry = mesh.geometry;
    const solid = solidUnitBox(geometry,direction.y/length > drift);
    local.setFromBufferAttribute(geometry.attributes.position);
    local.getCenter(center);
    local.getSize(half).multiplyScalar(.5);
    for (let i = 0; i < mesh.count; i++,id++) {
      if ((id & 127) === 127) yield;
      // Use the actual Float32 transforms supplied to the GPU. Never update
      // the object's matrix, geometry bounds, instance data or picking state.
      mesh.getMatrixAt(i,matrix);
      matrix.premultiply(mesh.matrixWorld);
      const m = matrix.elements, at = id*6;
      for (let k = 0; k < 3; k++) {
        const a = axis[k];
        const mid = signs[k]*(m[a]*center.x+m[a+4]*center.y+m[a+8]*center.z+m[a+12]);
        const span = Math.abs(m[a])*half.x+Math.abs(m[a+4])*half.y+Math.abs(m[a+8])*half.z;
        boxes[at+2*k] = mid-span;
        boxes[at+2*k+1] = mid+span;
      }
      if(solid && (thin(m,0)||thin(m,4)||thin(m,8)))continue;
      const depth = boxes[at]+boxes[at+1];
      const u = Math.floor((boxes[at+2]+boxes[at+3]-sx*depth)*.5);
      const v = Math.floor((boxes[at+4]+boxes[at+5]-sy*depth)*.5);
      const cell = bucket(u,v,mask);
      next[id] = heads[cell];
      heads[cell] = id+1;
      // A clipped wall may still be a target. It must never hide others.
      if (solid && upright(m) && Math.min(m[0],m[5],m[10]) > 2*inset &&
          boxes[at+1]*speed[0]+boxes[at+3]*speed[1]+boxes[at+5]*speed[2] < nearest-depthBias) {
        walls[wallCount++] = at;
      }
    }
  }
  let work = 0;
  for (let i = 0; i < wallCount; i++) {
    if ((i & 127) === 127) yield;
    const at = walls[i];
    const x0 = Math.floor(boxes[at+2]-sx*boxes[at+1]), x1 = Math.floor(boxes[at+3]-sx*boxes[at]);
    const y0 = Math.floor(boxes[at+4]-sy*boxes[at+1]), y1 = Math.floor(boxes[at+5]-sy*boxes[at]);
    // Only local kit pieces are suitable blockers. Reject bad or oversized
    // extents rather than sweeping the entire map for one object.
    if ((x1-x0+1)*(y1-y0+1)>4096) continue;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      for (let j = heads[bucket(x,y,mask)]-1; j >= 0; j = next[j]-1) {
        if ((++work & 4095) === 0) yield;
        if (!hidden[j] && covered(boxes,j*6,at,slow,fast,reverse)) hidden[j] = 1;
      }
    }
  }
  return masks;
}
