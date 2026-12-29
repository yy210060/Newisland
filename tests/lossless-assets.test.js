import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// Authoring-order vertex, bone-weight and index streams, before meshopt.
// Compare decoded bytes, catching even vertex rotation within a triangle.
const assets=[
  ['cloud',25348,'8033c3b0b0275894135d822e232998d131f373cda45f2804a31178e9ed78e194'],
  ['moon',131968,'919ac83377a24d522bd96ff3df930a77e4a2f7c2dea7199c8a41d15b03cf8822'],
  ['nagoya-bus',268488,'59fdc9822c882c9953d48ea5edb54916c16661638558e10617571364caba0595'],
  ['sun',17128,'ffa014eb005a749e3f81a12f19c2f849f7ec215c9bee6213e41553577cb60c46'],
  ['whale',153056,'7b347ce448657322047a25530a21046ab639a6858169dd59a6abb48179dcbe8d']
];
for(const [name,limit,expected] of assets) test('Lossless scene geometry · '+name,async()=>{
  const bytes=await readFile(new URL('../public/art/atlas-'+name+'.glb',import.meta.url));
  const end=20+bytes.readUInt32LE(12);
  const g=JSON.parse(bytes.subarray(20,end));
  assert.ok(bytes.length<=limit);
  assert.ok(g.extensionsRequired.includes('EXT_meshopt_compression'));
  await MeshoptDecoder.ready;
  const digest=createHash('sha256');
  for(const [i,view] of g.bufferViews.entries()) {
    if(!g.accessors.some(a=>a.bufferView===i))continue;
    const compressed=view.extensions?.EXT_meshopt_compression;
    if(!compressed){
      const start=end+8+(view.byteOffset??0);
      digest.update(bytes.subarray(start,start+view.byteLength));
      continue;
    }
    const {count,byteStride,byteLength,byteOffset,mode}=compressed;
    const start=end+8+byteOffset;
    const data=bytes.subarray(start,start+byteLength);
    assert.equal(count*byteStride,view.byteLength);
    assert.ok(view.byteLength<=61712);
    digest.update(await MeshoptDecoder.decodeGltfBufferAsync(count,byteStride,data,mode));
  }
  assert.equal(digest.digest('hex'),expected);
});

test('The map loader retains the original mesh counts, whale rig and shared image sources',async t=>{
  // Node has no bitmap decoder. Count each request to decode an embedded
  // image; the actual geometry and skinning pass through the normal loader.
  let decoded=0;
  const saved={self:globalThis.self,createImageBitmap:globalThis.createImageBitmap};
  t.after(()=>{
    for(const [k,v] of Object.entries(saved)){
      if(v===undefined)delete globalThis[k];
      else globalThis[k]=v;
    }
  });
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>{decoded++;return {width:1,height:1,close(){}};};
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const originals={
    cloud:[852,1700,0],moon:[642,1200,3],'nagoya-bus':[3598,4082,3],
    sun:[559,960,0],whale:[4373,8734,0]
  };
  for(const [name,counts] of Object.entries(originals)){
    decoded=0;
    const bytes=await readFile(new URL('../public/art/atlas-'+name+'.glb',import.meta.url));
    const {scene}=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'');
    let vertices=0,triangles=0;
    scene.traverse(node=>{
      if(!node.isMesh)return;
      vertices+=node.geometry.attributes.position.count;
      triangles+=node.geometry.index.count/3;
    });
    assert.deepEqual([vertices,triangles,decoded],counts,name);
    if(name==='whale')assert.ok(scene.getObjectByName('WhaleTail').isBone);
  }
});
