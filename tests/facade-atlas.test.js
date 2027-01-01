import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  BoxGeometry, Color, Group, InstancedMesh, LinearMipmapLinearFilter, Matrix4,
  MeshStandardMaterial, RepeatWrapping, ShaderLib, SRGBColorSpace
} from 'three';
import { facadeAtlas, facadeLayer } from '../src/facade-atlas.js';
import { materialFor } from '../src/materials.js';
import { overviewBlocks } from '../src/overview-blocks.js';

const finishes = ['brick', 'stone', 'concrete', 'timber'];

test('each facade layer retains the entire normal and linear grey image, including the tile edges', () => {
  const map = facadeAtlas();
  assert.equal(facadeAtlas(), map);
  assert.ok(map.isDataArrayTexture && map.generateMipmaps);
  assert.equal(map.wrapS, RepeatWrapping);
  assert.equal(map.wrapT, RepeatWrapping);
  assert.equal(map.minFilter, LinearMipmapLinearFilter);
  assert.notEqual(map.colorSpace, SRGBColorSpace);
  const { data, width, height, depth } = map.image;
  assert.equal(depth, finishes.length);
  assert.equal(data.length, width * height * depth * 4);
  for (const [index, name] of finishes.entries()) {
    const material = materialFor(name);
    assert.equal(facadeLayer(material), index);
    for (const original of [material.map, material.normalMap]) {
      assert.deepEqual([original.image.width, original.image.height], [width, height]);
      assert.equal(original.magFilter, map.magFilter);
      assert.equal(original.anisotropy, map.anisotropy);
      assert.notEqual(original.image.data.buffer, data.buffer);
    }
    const grey = material.map.image.data, normal = material.normalMap.image.data;
    const layer = data.subarray(index * grey.length, (index + 1) * grey.length);
    assert.ok(layer.every((byte, i) => byte === ((i % 4 === 3) ? grey[i - 3] : normal[i])), name);
    assert.ok(grey.every((byte, i) => byte === ((i % 4 === 3) ? 255 : grey[i - i % 4])), name);
  }
});

test('reflective, untextured, fabric and custom finishes stay independent', () => {
  for (const name of ['glass', 'metal', 'paint', 'roof', 'linen', 'terrazzo']) {
    assert.equal(facadeLayer(materialFor(name)), -1, name);
  }
  assert.equal(facadeLayer(new MeshStandardMaterial()), -1);
  assert.equal(facadeLayer(materialFor('timber').clone()), -1);
});

function block(root, shape, name, id) {
  const mesh = new InstancedMesh(shape, materialFor(name), 2);
  mesh.userData.districtBatch = .025;
  mesh.receiveShadow = true;
  for (let i = 0; i < mesh.count; i++) {
    const x = id * 2 + i;
    mesh.setMatrixAt(i, new Matrix4().makeScale(1.5, 2, .75).setPosition(x, .5, 2));
    mesh.setColorAt(i, new Color(x / 16, .75, .25));
  }
  mesh.computeBoundingSphere();
  root.add(mesh);
  return mesh;
}

test('a mixed cell batches four surfaces without changing close meshes, placements, UVs or sign lighting', () => {
  const root = new Group(), shape = new BoxGeometry();
  const names = ['timber', 'concrete', 'brick', 'stone'];
  const original = names.map((name, i) => block(root, shape, name, i));
  const glass = block(root, shape, 'glass', 4);
  const door = block(root, shape, 'timber', 5);
  door.userData.sliding = [{ index: 0, x: 10, slide: 1 }];
  const { blocks, sources } = overviewBlocks(root);
  assert.equal(sources.has(glass), false);
  assert.equal(sources.has(door), false);
  assert.equal(blocks.children.length, 1);
  const batch = blocks.children[0], layers = batch.geometry.getAttribute('facadeLayer');
  assert.equal(batch.count, 8);
  assert.ok(layers.isInstancedBufferAttribute);
  assert.equal(layers.count, batch.count);
  assert.equal(shape.getAttribute('facadeLayer'), undefined);
  assert.equal(batch.geometry.index, shape.index);
  for (const key of ['position', 'normal', 'uv']) {
    assert.equal(batch.geometry.attributes[key], shape.attributes[key]);
  }
  for (const [i, mesh] of original.entries()) {
    assert.ok(sources.has(mesh));
    assert.equal(mesh.geometry, shape);
    assert.equal(mesh.material, materialFor(names[i]));
  }
  const seen = new Set(), matrix = new Matrix4(), sourceMatrix = new Matrix4();
  for (let i = 0; i < batch.count; i++) {
    batch.getMatrixAt(i, matrix);
    const x = matrix.elements[12], mesh = original[Math.floor(x / 2)];
    seen.add(x);
    mesh.getMatrixAt(x % 2, sourceMatrix);
    assert.ok(matrix.equals(sourceMatrix));
    assert.equal(batch.instanceColor.getX(i), x / 16);
    assert.equal(layers.getX(i), facadeLayer(mesh.material));
  }
  assert.equal(seen.size, batch.count);

  const program = material => {
    const shader = { ...ShaderLib.standard, uniforms: {} };
    material.onBeforeCompile(shader);
    return shader;
  };
  const shared = program(batch.material), near = program(original[0].material);
  const specs = shared.uniforms.facadeSpec.value;
  for (const [layer, name] of finishes.entries()) {
    const material = materialFor(name);
    const repeat = program(material).uniforms.instanceTiling.value;
    assert.deepEqual(specs[layer].toArray(), [repeat.x, repeat.y, material.roughness], name);
  }
  assert.ok(Object.values(shared.uniforms).some(u => u.value === facadeAtlas()));
  for (const key of ['shopLamp', 'shopAxis', 'shopPanel']) {
    assert.ok(near.uniforms[key]);
    assert.equal(shared.uniforms[key], near.uniforms[key]);
  }
});
