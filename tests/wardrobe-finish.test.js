import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { residents } from '../src/citizens.js';
import { buildCozyPerson, disposeCozyPerson } from '../src/cozy-people.js';
import { cozyLook } from '../src/cozy-looks.js';
import { wardrobePart } from '../src/wardrobe-finish.js';
import { residentAppearance } from '../src/resident-appearance.js';

const bytes = await readFile(new URL('../public/art/cozy-wardrobe.glb', import.meta.url));
const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
  bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');

test('rounded fingers follow their wrist on each body shape without editing the original GLB', () => {
  const bodies = scene.children.filter(g => g.userData.part?.startsWith('body_'));
  assert.equal(bodies.length, 3);
  for (const group of bodies) {
    const source = group.getObjectByProperty('isSkinnedMesh', true);
    const original = source.geometry.attributes.position;
    const before = original.array.slice();
    const { geometry } = wardrobePart(source, group.userData.part, 'skin');
    assert.deepEqual(original.array, before);
    assert.notEqual(geometry, source.geometry);
    const { position, skinWeight, skinIndex } = geometry.attributes;
    for (const side of ['L','R']) {
      const joint = source.skeleton.bones.findIndex(b => b.name === 'hand' + side);
      const tips = new Set();
      for (let i = original.count; i < position.count; ++i) {
        if (skinIndex.getX(i) !== joint) continue;
        assert.equal(skinWeight.getX(i), 1);
        const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(source.skeleton.boneInverses[joint]);
        assert.ok(p.y > .03 && p.y < .095 && Math.abs(p.z) < .043);
        if (p.y > .08) tips.add(Math.round(p.z / .02 + 1.5));
      }
      assert.equal(tips.size, 4, side);
    }
  }
});

test('all wardrobe styles keep their bind-pose height and reuse swatches without sharing outfit colors', () => {
  const swatches = new Map(), types = new Set();
  let first;
  for (const person of residents) {
    const appearance = residentAppearance(person);
    const rig = buildCozyPerson(scene, person, cozyLook(person, appearance.index), appearance);
    const bounds = new Box3().setFromObject(rig.model, true);
    assert.ok(Math.abs((bounds.max.y - bounds.min.y) * rig.scale - 1.075) < 1e-6);
    for (const { geometry, material } of rig.model.children.filter(m => m.isSkinnedMesh)) {
      if (material.userData.palette === 'eyes') {
        assert.ok(material.vertexColors);
        assert.equal(geometry.attributes.color.count, geometry.attributes.position.count);
      }
      const map = material.map;
      if (!map) continue;
      assert.equal(geometry.attributes.uv.count, geometry.attributes.position.count);
      if (swatches.has(map.name)) assert.equal(map, swatches.get(map.name));
      swatches.set(map.name,map);
      types.add(map.name);
    }
    if (!first) first = rig;
    else {
      assert.notEqual(first.shirts[0], rig.shirts[0]);
      rig.shirts[0].color.set(0xff0000);
      assert.notEqual(first.shirts[0].color.getHex(), 0xff0000);
      disposeCozyPerson(rig);
    }
  }
  disposeCozyPerson(first);
  assert.deepEqual(types, new Set(['wardrobe-face','wardrobe-locks','wardrobe-jersey','wardrobe-knit','wardrobe-linen']));
});

test('detailed local roles never attach a resident pick target to their loaded GLB', async()=>{
  const {extras}=await import('../src/scene-people.js');
  for(const actor of extras){
    const rig=buildCozyPerson(scene,actor,cozyLook(actor,1),{skin:'#e7bd84',hair:'#312215',shirt:'#446d8c'});
    rig.model.traverse(obj=>assert(!obj.userData.person && !obj.userData.walker));
    disposeCozyPerson(rig);
  }
});
