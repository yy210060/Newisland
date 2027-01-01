// Rebuild only after changing the matching GLBs. No runtime or package.json dependencies.
//   tools=$(mktemp -d)
//   npm install --prefix "$tools" --ignore-scripts --no-audit --no-fund meshoptimizer@1.3.0
//   MESHOPT_PATH="$tools/node_modules/meshoptimizer/index.js" node scripts/prepare-prop-lods.mjs
// Optional --check compares the regenerated files without writing them.
// v1: uint32le header length, UTF-8 JSON, then meshopt index streams. Each
// [payload-relative byte offset, byte length, index count] addresses a stream.
// Keys match GLTFLoader's mesh/primitive associations, not object traversal order.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const { MeshoptSimplifier: reduce, MeshoptEncoder: encode } = await import(
  process.env.MESHOPT_PATH ? pathToFileURL(process.env.MESHOPT_PATH).href : 'meshoptimizer'
);
await Promise.all([MeshoptDecoder.ready, reduce.ready, encode.ready]);
const root = new URL('../public/art/', import.meta.url);
const check = process.argv.includes('--check');
const names = ['atlas-matra-val-256', 'atlas-cargo-ship', 'atlas-cruise-ship',
  'atlas-human-rights-beach', 'airport-friren'];

// Read the same normalized vertex arrays as the client, without decoding
// embedded image assets. All source materials and textures stay in the GLB.
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .register(() => ({ name: 'skipImages', loadMaterial: async () => new MeshStandardMaterial() }));

function attributes({ position, normal, uv }) {
  const weights = uv ? [.3, .3, .3, 1, 1] : [.3, .3, .3];
  const stride = weights.length;
  const xyz = new Float32Array(position.count * 3);
  const data = new Float32Array(position.count * stride);
  for (let i = 0; i < position.count; i++) {
    for (let k = 0; k < 3; k++) {
      xyz[i * 3 + k] = position.getComponent(i, k);
      data[i * stride + k] = normal.getComponent(i, k);
    }
    if (uv) {
      data[i * stride + 3] = uv.getX(i);
      data[i * stride + 4] = uv.getY(i);
    }
  }
  assert(xyz.every(Number.isFinite) && data.every(Number.isFinite));
  // Allow collapses across duplicated hard normals. Protect UV splits,
  // including every copy of a position shared between multiple islands.
  const locks = new Uint8Array(position.count);
  if (uv) {
    const same = reduce.generatePositionRemap(xyz, 3);
    for (let i = 0; i < position.count; i++) {
      const k = same[i];
      if (uv.getX(i) !== uv.getX(k) || uv.getY(i) !== uv.getY(k)) locks[k] = 2;
    }
    for (let i = 0; i < position.count; i++) locks[i] = locks[same[i]];
  }
  return { xyz, data, stride, weights, locks };
}

function bounds(positions, indices) {
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const i of indices) {
    for (let k = 0; k < 3; k++) {
      const value = positions[3 * i + k];
      box[k] = Math.min(box[k], value);
      box[k + 3] = Math.max(box[k + 3], value);
    }
  }
  return box;
}

function levels(geometry, train) {
  const { xyz, data, stride, weights, locks } = attributes(geometry.attributes);
  const original = Uint32Array.from(geometry.index.array);
  const box = bounds(xyz, original);
  // Hold the train's extreme faces in place, including the corners of
  // narrow windows and railings. Locking one isolated vertex is insufficient.
  if (train) {
    for (let i = 0; i < original.length; i += 3) {
      for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) {
        const n = xyz[original[i + j] * 3 + k];
        if (n === box[k] || n === box[k + 3]) locks[original[i]] = locks[original[i + 1]] = locks[original[i + 2]] = 1;
      }
    }
  }
  const scale = reduce.getScale(xyz, 3);
  function simplify(ratio, tolerance) {
    const target = 3 * Math.floor(original.length / 3 * ratio);
    const flags = ['Permissive', 'PreserveFolds'];
    // Numerous individual fittings on the train can disappear when they
    // are sub-pixel. Keep disconnected components everywhere else.
    for (const options of train ? [[...flags, 'Prune'], flags] : [flags]) {
      const [indices, error] = reduce.simplifyWithAttributes(original, xyz, 3, data, stride,
        weights, locks, target, tolerance, options);
      if (indices.length < target * .7 || error > tolerance + 1e-6) continue;
      if (bounds(xyz, indices).every((n, k) => Math.abs(n - box[k]) <= scale * tolerance * 2)) return indices;
    }
    return original;
  }
  const mid = simplify(.5, .005);
  let far = simplify(.15, .014);
  if (train && far.length > mid.length) far = simplify(.15, .008);
  // Keep the original for modest savings. Avoid spending bandwidth on
  // almost identical copies of an already small or constrained part.
  return mid.length < .9 * original.length && far.length < mid.length ? { mid, far } : null;
}

function compress(indices, count) {
  assert(indices.length > 0 && indices.length % 3 === 0 && indices.every(x => x < count));
  const packed = encode.encodeIndexBuffer(
    new Uint8Array(indices.buffer, indices.byteOffset, indices.byteLength), indices.length, 4);
  // Check the actual browser decoder, including the beach's 32-bit part.
  const ArrayType = count > 65535 ? Uint32Array : Uint16Array;
  const decoded = new ArrayType(indices.length);
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(decoded.buffer), decoded.length, decoded.BYTES_PER_ELEMENT, packed);
  // The codec can rotate each triangle cyclically, preserving winding.
  for (let i = 0; i < decoded.length; i += 3) {
    const j = decoded[i] === indices[i] ? 0 : decoded[i] === indices[i + 1] ? 1 : 2;
    for (let k = 0; k < 3; k++) assert.equal(decoded[i + k], indices[i + (j + k) % 3]);
  }
  return packed;
}

async function prepare(name) {
  const glb = await readFile(new URL(name + '.glb', root));
  const source = createHash('sha256').update(glb).digest('hex').slice(0, 16);
  const { scene, parser } = await loader.parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '');
  const parts = [], chunks = [];
  let offset = 0, near = 0, mid = 0, far = 0;
  function add(indices, vertices) {
    const buf = compress(indices, vertices);
    chunks.push(buf);
    const descriptor = [offset, buf.length, indices.length];
    offset += buf.length;
    return descriptor;
  }
  scene.traverse(node => {
    if (!node.isMesh) return;
    const { geometry: g } = node;
    const { meshes: mesh, primitives: primitive } = parser.associations.get(node);
    assert(!node.isSkinnedMesh && !node.morphTargetInfluences && g.index && g.attributes.normal);
    assert(Number.isInteger(mesh) && Number.isInteger(primitive));
    const vertices = g.attributes.position.count, indices = g.index.count;
    const lod = indices >= 1500 && levels(g, name === 'atlas-matra-val-256');
    near += indices / 3;
    mid += (lod ? lod.mid.length : indices) / 3;
    far += (lod ? lod.far.length : indices) / 3;
    if (lod) parts.push({ mesh, primitive, vertices, indices, mid: add(lod.mid, vertices), far: add(lod.far, vertices) });
  });
  assert(near > mid && mid > far && parts.length);
  const header = Buffer.from(JSON.stringify({ version: 1, source, parts }));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(header.length);
  const output = Buffer.concat([size, header, ...chunks]);
  const path = new URL('lod/' + name + '.bin', root);
  if (check) assert((await readFile(path)).equals(output), 'Outdated LOD for ' + name);
  else await writeFile(path, output);
  console.log(JSON.stringify({ name, source, parts: parts.length, near, mid, far, bytes: output.length }));
}

if (!check) await mkdir(new URL('lod/', root), { recursive: true });
for (const name of names) await prepare(name);
