import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { MeshStandardMaterial } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

// Set up the same manifest entries that Vite supplies to the browser.
const manifest = {}, sources = {};
globalThis.__ATLAS_LOD_VERSIONS__ = manifest;
globalThis.__ATLAS_ART_VERSIONS__ = sources;
const { unpackLevels, loadLevels, rememberPrimitives, watchProp } = await import('../src/model-levels.js');
const { indexedLevel, propLevel, propDetail } = await import('../src/prop-detail.js');
delete globalThis.__ATLAS_LOD_VERSIONS__;
delete globalThis.__ATLAS_ART_VERSIONS__;
const root = new URL('../public/art/', import.meta.url);
const buffer = b => b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const hash = b => createHash('sha256').update(b).digest('hex').slice(0, 16);
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .register(() => ({ name: 'skipImages', loadMaterial: async () => new MeshStandardMaterial() }));

const budgets = {
  'atlas-matra-val-256': [56150, 34000, 21000, 120000],
  'atlas-cargo-ship': [124624, 64000, 22000, 170000],
  'atlas-cruise-ship': [61027, 32000, 17000, 100000],
  'atlas-human-rights-beach': [71470, 39000, 15000, 185000],
  'airport-friren': [88324, 50000, 21000, 210000]
};
for (const [name, [original, midLimit, farLimit, byteLimit]] of Object.entries(budgets)) {
  test(name + ' shares original attributes across both compressed levels and recovers full detail', async t => {
    const glb = await readFile(new URL(name + '.glb', root));
    const side = await readFile(new URL('lod/' + name + '.bin', root));
    assert.ok(side.length <= byteLimit);
    sources[name] = hash(glb);
    manifest[name] = hash(side);
    const { scene, parser } = await loader.parseAsync(buffer(glb), '');
    const records = unpackLevels(buffer(side), sources[name], MeshoptDecoder);
    const seen = new Set();
    let near = 0, mid = 0, far = 0;
    scene.traverse(node => {
      if (!node.isMesh) return;
      const ref = parser.associations.get(node), key = ref.meshes + ':' + ref.primitives;
      const geometry = node.geometry, record = records.get(key);
      near += geometry.index.count / 3;
      mid += (record?.mid.length ?? geometry.index.count) / 3;
      far += (record?.far.length ?? geometry.index.count) / 3;
      if (!record) return;
      assert.ok(!node.isSkinnedMesh && !node.morphTargetInfluences);
      assert.equal(record.vertices, geometry.attributes.position.count);
      assert.equal(record.indices, geometry.index.count);
      assert.ok(record.indices > record.mid.length && record.mid.length > record.far.length);
      for (const indices of [record.mid, record.far]) {
        const reduced = indexedLevel(geometry, indices);
        assert.ok(indices instanceof (record.vertices > 65535 ? Uint32Array : Uint16Array));
        assert.equal(reduced.index.array, indices);
        assert.equal(indexedLevel(geometry, indices), reduced);
        assert.equal(reduced.boundingBox, geometry.boundingBox);
        assert.equal(reduced.boundingSphere, geometry.boundingSphere);
        for (const [k, a] of Object.entries(geometry.attributes)) assert.equal(reduced.attributes[k], a);
      }
      seen.add(key);
    });
    assert.deepEqual(seen, new Set(records.keys()));
    assert.equal(near, original);
    assert.ok(mid <= midLimit && far <= farLimit);
    assert.throws(() => unpackLevels(buffer(side), 'stale', MeshoptDecoder), /Stale/);
    assert.throws(() => unpackLevels(buffer(side).slice(0, -1), sources[name], MeshoptDecoder), /range/);

    // The template is kept intact and all mounted copies share one pack.
    globalThis.document = {};
    t.after(() => { delete globalThis.document; });
    const request = t.mock.method(globalThis, 'fetch', async url => {
      assert.equal(url, '/art/lod/' + name + '.bin?v=' + manifest[name]);
      return { ok: true, arrayBuffer: async () => buffer(side) };
    });
    rememberPrimitives(name, scene, parser);
    const first = scene.clone(true), second = scene.clone(true);
    const meshes = root => {
      const result = [];
      root.traverse(node => { if (node.isMesh) result.push(node.geometry); });
      return result;
    };
    const count = root => meshes(root).reduce((n, g) => n + g.index.count / 3, 0);
    const originalGeometry = meshes(scene);
    const update = propDetail(first);
    const updateSecond = propDetail(second);
    watchProp(name, first);
    watchProp(name, second);
    await loadLevels(name);
    assert.equal(request.mock.callCount(), 1);
    update(1, false);
    updateSecond(1, false);
    assert.equal(count(first), far);
    assert.equal(count(scene), near);
    const copies = meshes(second);
    meshes(first).forEach((g, i) => assert.equal(g, copies[i]));
    update(1.6, false);
    assert.equal(count(first), mid);
    assert.equal(count(second), far);
    update(1, true);
    meshes(first).forEach((g, i) => assert.equal(g, originalGeometry[i]));
  });
}

test('zoom keeps the preceding level around both transitions and forced quality always wins', () => {
  assert.equal(propLevel(1.25, 'far', false), 'far');
  assert.equal(propLevel(1.25, 'mid', false), 'mid');
  assert.equal(propLevel(2, 'mid', false), 'mid');
  assert.equal(propLevel(2, 'full', false), 'full');
  assert.equal(propLevel(1, 'far', true), 'full');
  assert.equal(propLevel(3, 'far', false), 'full');
});

test('unlisted, missing or stale packs leave the original geometry available', async t => {
  globalThis.document = {};
  t.after(() => { delete globalThis.document; });
  assert.equal(loadLevels('cozy-wardrobe'), undefined);
  manifest.missing = manifest.stale = 'test';
  const data = await readFile(new URL('lod/atlas-matra-val-256.bin', root));
  t.mock.method(globalThis, 'fetch', async url => ({ ok: url.includes('stale'), arrayBuffer: async () => buffer(data) }));
  assert.equal(await loadLevels('missing'), null);
  assert.equal(await loadLevels('stale'), null);
  const original = {};
  assert.equal(indexedLevel(original, null), original);
});
