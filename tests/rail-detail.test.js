import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {coastalAlignment,coastalRailArt,forestRailArt,loadModularTrack,railDetail} from '../src/rail-art.js';
import {forestRailCurve} from '../src/forest-rail.js';
import {ranges} from '../src/islands.js';

function inspectRails(source, bars, tiles, stride) {
  const p = source.attributes.position, index = bars.geometry.index.array;
  const {min,max} = source.boundingBox;
  const row = i => Math.round(20*(p.getZ(i)-min.z)/(max.z-min.z));
  const count = index.length/tiles;
  // Each longitudinal span must retain all eighteen sides of both rails,
  // plus the source caps. The same continuous topology wraps every tile.
  const spans = new Map();
  for (let i = 0; i < count; i += 3) {
    const points = [index[i], index[i+1], index[i+2]];
    const side = Math.sign(p.getX(points[0]));
    assert.ok(points.every(v => Math.sign(p.getX(v)) === side));
    const start = Math.min(...points.map(row)), end = Math.max(...points.map(row));
    if (start === end) {
      assert.ok(start === 0 || end === 20);
      continue;
    }
    assert.equal(end-start,stride);
    const key = side+'/'+start;
    spans.set(key, (spans.get(key) ?? 0) + 1);
  }
  assert.equal(spans.size,40/stride);
  assert.ok([...spans.values()].every(n => n === 36));
  for (let tile = 1; tile < tiles; tile++) {
    for (let j = 0; j < count; j++) {
      assert.equal(index[tile*count+j], index[j]+tile*p.count);
    }
  }
}

function inspectTimber(timber) {
  const {position,normal} = timber.attributes, index = timber.index.array;
  const v = i => new Vector3().fromBufferAttribute(position,i);
  for (let i = 0; i < 36; i += 3) {
    const a = v(index[i]), b = v(index[i+1]), c = v(index[i+2]);
    const direction = b.sub(a).cross(c.sub(a)).normalize();
    assert.ok(direction.dot(new Vector3().fromBufferAttribute(normal,index[i])) > .999);
  }
}

test('coastal and Alishan track levels keep all sleepers, profiles and materials across zoom and GLB arrival', async t => {
  const bytes = await readFile(new URL('../public/art/atlas-rail-modules.glb',import.meta.url));
  const saved = {self:globalThis.self,createImageBitmap:globalThis.createImageBitmap,document:globalThis.document};
  t.after(() => {
    for (const [key,value] of Object.entries(saved)) {
      if (value === undefined) delete globalThis[key];
      else globalThis[key] = value;
    }
  });
  globalThis.self = globalThis;
  globalThis.createImageBitmap = async () => ({width:1,height:1,close(){}});
  const glb = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
  t.mock.method(GLTFLoader.prototype,'loadAsync',async () => glb);
  globalThis.document = {};
  const shore = new Group(), ridge = new Group();
  const coastFallback = new Group(), forestFallback = new Group();
  shore.add(coastFallback);
  ridge.add(forestFallback);
  const ready = [
    loadModularTrack(shore,coastFallback,coastalAlignment(),coastalRailArt),
    loadModularTrack(ridge,forestFallback,forestRailCurve(ranges.find(r => r.profile==='tashan')),forestRailArt)
  ];
  const show = railDetail(shore,ridge);
  show(1);
  const groups = await Promise.all(ready);
  assert.ok(!coastFallback.visible && !forestFallback.visible);
  const originals = groups.map(group => group.children.map(m => m.geometry));
  const instances = groups.map(group => group.children[1].instanceMatrix.array.slice());
  const totals = () => groups.map(group => group.children.reduce((n,m) => n+(m.count??1)*m.geometry.index.count/3,0));
  assert.deepEqual(totals(),[376568,62152]);
  show(1);
  assert.deepEqual(totals(),[51088,14552]);
  for (const [i,group] of groups.entries()) {
    const [bars,sleepers] = group.children;
    const tiles = i ? 17 : 103;
    assert.equal(sleepers.count,tiles*10);
    inspectRails(glb.scene.getObjectByName('rail-bars').geometry,bars,tiles,i ? 2 : 4);
    inspectTimber(sleepers.geometry);
    for (const [j,mesh] of group.children.entries()) {
      assert.equal(mesh.material,glb.scene.children[j].material);
      for (const [attr,array] of Object.entries(originals[i][j].attributes)) assert.equal(mesh.geometry.attributes[attr],array);
    }
  }
  show(1.44);
  assert.deepEqual(totals(),[51088,14552]);
  show(1.8);
  assert.deepEqual(totals(),[162328,39032]);
  show(1.44);
  assert.deepEqual(totals(),[162328,39032]);
  show(3);
  assert.deepEqual(totals(),[376568,62152]);
  show(2.16);
  assert.deepEqual(totals(),[376568,62152]);
  show(.7);
  const late = railDetail(shore,ridge);
  late(.7,true);
  for (const [i,group] of groups.entries()) {
    for (const [j,mesh] of group.children.entries()) assert.equal(mesh.geometry,originals[i][j]);
    assert.deepEqual(group.children[1].instanceMatrix.array,instances[i]);
  }
});
