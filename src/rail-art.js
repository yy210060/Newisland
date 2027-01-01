import * as THREE from 'three';
import { loadCloseModel } from './close-models.js';
import { railPoint } from './rail-geometry.js';
import { railLevels } from './rail-detail.js';

const wrap = turn => THREE.MathUtils.euclideanModulo(turn, 1);
export const coastalRailArt = { name: 'coastal-modular-track', gauge: .632, railTop: .036 };
export const forestRailArt = { name: 'alishan-modular-track', gauge: .84, railTop: .179 };

export function coastalAlignment() {
  const curve = new THREE.Curve();
  curve.arcLengthDivisions = 2048;
  curve.getPoint = railPoint;
  return curve;
}

function readPart(template, name) {
  const mesh = template.getObjectByName(name);
  if (!mesh?.isMesh || !mesh.geometry.index) return null;
  const geometry = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geometry.computeBoundingBox();
  return { geometry, material: mesh.material };
}

// Register the fallback synchronously, so a camera created before the GLB
// finishes loading can select the right level on its first rendered frame.
const trackSlots = new WeakMap();
export function railDetail(...roots) {
  const slots = new Set();
  for (const root of roots) root.traverse(node => {
    const slot = trackSlots.get(node);
    if (slot) slots.add(slot);
  });
  return (scale, force = false) => {
    for (const slot of slots) slot.select?.(scale,force);
  };
}

export function makeModularTrack(template, curve, { name, gauge, railTop }, slot = {}) {
  template.updateMatrixWorld(true);
  const strip = readPart(template, 'rail-bars');
  const tie = readPart(template, 'rail-tie');
  if (!strip || !tie) {
    strip?.geometry.dispose();
    tie?.geometry.dispose();
    return null;
  }

  const group = new THREE.Group();
  group.name = name;
  const { geometry } = strip, { min, max } = geometry.boundingBox;
  const sourceSpan = max.z - min.z;
  const tileCount = Math.ceil(curve.getLength() / (sourceSpan * gauge));
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  const locations = new Float32Array(tileCount * position.count * 3);
  const normals = new Float32Array(locations.length);
  const uvs = new Float32Array(tileCount * position.count * 2);
  const indices = new Uint32Array(tileCount * geometry.index.count);
  const local = new THREE.Vector3();
  const localNormal = new THREE.Vector3();
  const result = new THREE.Vector3();

  function frame(turn) {
    const center = curve.getPointAt(wrap(turn));
    const tangent = curve.getPointAt(wrap(turn + .00004))
      .sub(curve.getPointAt(wrap(turn - .00004))).normalize();
    const across = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
    const up = tangent.clone().cross(across);
    center.addScaledVector(up, railTop);
    return { center, tangent, across, up };
  }

  for (let tile = 0; tile < tileCount; tile++) {
    const frames = new Map();
    for (let vertex = 0; vertex < position.count; vertex++) {
      local.fromBufferAttribute(position, vertex);
      if (!frames.has(local.z)) {
        const fraction = (local.z - min.z) / sourceSpan;
        frames.set(local.z, frame((tile + fraction) / tileCount));
      }
      const { center, tangent, across, up } = frames.get(local.z);
      const offset = tile * position.count + vertex;
      result.copy(center).addScaledVector(across, local.x * gauge).addScaledVector(up, local.y * gauge);
      result.toArray(locations, offset * 3);
      localNormal.fromBufferAttribute(normal, vertex);
      result.copy(across).multiplyScalar(localNormal.x).addScaledVector(up, localNormal.y)
        .addScaledVector(tangent, localNormal.z).normalize();
      result.toArray(normals, offset * 3);
      uvs[offset * 2] = uv.getX(vertex);
      uvs[offset * 2 + 1] = uv.getY(vertex);
    }
    for (let index = 0; index < geometry.index.count; index++) {
      indices[tile * geometry.index.count + index] = tile * position.count + geometry.index.getX(index);
    }
  }
  const rails = new THREE.BufferGeometry();
  rails.setAttribute('position', new THREE.BufferAttribute(locations, 3));
  rails.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  rails.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  rails.setIndex(new THREE.BufferAttribute(indices, 1));
  rails.computeBoundingSphere();
  const bars = new THREE.Mesh(rails, strip.material);
  bars.name = 'running-rails';

  // The straight source segment contains ten evenly spaced sleepers.
  const sleeperCount = tileCount * 10;
  const sleepers = new THREE.InstancedMesh(tie.geometry, tie.material, sleeperCount);
  sleepers.name = 'sleepers-and-fasteners';
  const transform = new THREE.Matrix4();
  const scale = new THREE.Vector3(gauge, gauge, gauge);
  for (let i = 0; i < sleeperCount; i++) {
    const { center, tangent, across, up } = frame((i + .5) / sleeperCount);
    transform.makeBasis(across, up, tangent).scale(scale).setPosition(center);
    sleepers.setMatrixAt(i, transform);
  }
  sleepers.computeBoundingSphere();
  bars.receiveShadow = sleepers.receiveShadow = true;
  group.add(bars, sleepers);
  slot.select = railLevels(geometry,bars,sleepers,tileCount,name === forestRailArt.name);
  trackSlots.set(group,slot);
  geometry.dispose();
  return group;
}

export function loadModularTrack(parent, fallback, curve, design, invalidate) {
  if (typeof document === 'undefined') return Promise.resolve(null);
  const slot = {};
  trackSlots.set(fallback,slot);
  return loadCloseModel('atlas-rail-modules').then(template => {
    if (!template) return null;
    const track = makeModularTrack(template, curve, design, slot);
    if (track) {
      parent.add(track);
      fallback.visible = false;
      invalidate?.();
    }
    return track;
  });
}
