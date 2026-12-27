import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Box3, Vector3 } from 'three';

test('the compressed airport exhibit retains every original vertex, index, texture and display dimension', async t => {
  const bytes=await readFile(new URL('../public/art/airport-friren.glb',import.meta.url));
  assert.ok(bytes.length<1_650_000);
  const end=20+bytes.readUInt32LE(12);
  const doc=JSON.parse(bytes.subarray(20,end));
  assert.equal(doc.nodes.length,44);
  assert.equal(doc.materials.length,15);
  assert.equal(doc.images.length,2);
  const saved={self:globalThis.self,createImageBitmap:globalThis.createImageBitmap};
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  t.after(()=>{
    for(const [key,value] of Object.entries(saved)) {
      if(value===undefined)delete globalThis[key];
      else globalThis[key]=value;
    }
  });
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const {scene,parser}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const dimensions=new Box3().setFromObject(scene,true).getSize(new Vector3());
  assert.ok(dimensions.distanceTo(new Vector3(3.4623016220722462,4.324887265415882,3.2331522279276346))<1e-8);
  // Raw buffer views from the source GLB, in authoring order, including
  // the two PNG files. This also catches triangle or vertex reordering.
  const digest=createHash('sha256');
  for(let i=0;i<doc.bufferViews.length;i++)digest.update(new Uint8Array(await parser.getDependency('bufferView',i)));
  assert.equal(digest.digest('hex'),'47cd9739669966a25d6287ba112b2b80e0462f54341cfa13b6f6fc6d53e3bb04');
});
