// Uses the same external MESHOPT_PATH and --check workflow as prepare-prop-lods.
// Only the distant display mesh uses this pack. Protect joints and extrema,
// keeping original skin weights, material boundaries, morphs and seam vertices.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile,writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { wardrobePart } from '../src/wardrobe-finish.js';
import { unpackLevels } from '../src/model-levels.js';

const {MeshoptEncoder,MeshoptSimplifier}=await import(
  process.env.MESHOPT_PATH?pathToFileURL(process.env.MESHOPT_PATH).href:'meshoptimizer');
await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready,MeshoptDecoder.ready]);
const input=await readFile(new URL('../public/art/cozy-wardrobe.glb',import.meta.url));
const source=createHash('sha256').update(input).digest('hex').slice(0,16);
const {scene,parser}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(input.buffer.slice(input.byteOffset,input.byteOffset+input.byteLength),'');
const parts=[],payload=[];
let bytes=0,full=0,total=0;
for(const group of scene.children){
  const id=group.userData.part;
  if(!id)continue;
  group.traverse(node=>{
    if(!node.isSkinnedMesh||node.material.userData.palette==='fix_blush')return;
    const {meshes:mesh,primitives:primitive}=parser.associations.get(node);
    const {geometry:g}=wardrobePart(node,id,node.material.userData.palette);
    const {position:p,normal:n,skinIndex:joints,skinWeight:weights}=g.attributes;
    const original=Uint32Array.from(g.index.array);
    const vertices=p.count,indices=original.length;
    const stride=3+node.skeleton.bones.length;
    const attributes=new Float32Array(vertices*stride);
    const lock=new Uint8Array(vertices);
    const extremes=Array(6).fill(0);
    for(let i=0;i<vertices;i++){
      for(let c=0;c<3;c++){
        attributes[i*stride+c]=n.getComponent(i,c);
        if(p.getComponent(i,c)<p.getComponent(extremes[c],c))extremes[c]=i;
        if(p.getComponent(i,c)>p.getComponent(extremes[c+3],c))extremes[c+3]=i;
      }
      for(let c=0;c<4;c++)attributes[i*stride+3+joints.getComponent(i,c)]=weights.getComponent(i,c);
      if(weights.getY(i)>.12)lock[i]=1;
    }
    for(const i of extremes)lock[i]=1;
    const [out]=MeshoptSimplifier.simplifyWithAttributes(original,Float32Array.from(p.array),3,
      attributes,stride,[.04,.04,.04,...node.skeleton.bones.map(()=>.5)],lock,
      3*Math.max(12,Math.ceil(indices/3*.23)),.053,['PreserveFolds']);
    assert(out.length>0&&out.every(i=>i<vertices));
    full+=indices;
    if(out.length>=indices*.88){total+=indices;return;}
    total+=out.length;
    const compressed=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(out.buffer,out.byteOffset,out.byteLength),out.length,4);
    parts.push({mesh,primitive,vertices,indices,far:[bytes,compressed.length,out.length]});
    payload.push(compressed);
    bytes+=compressed.length;
  });
}
const header=Buffer.from(JSON.stringify({version:1,source,parts}));
const prefix=Buffer.alloc(4);prefix.writeUInt32LE(header.length);
const result=Buffer.concat([prefix,header,...payload]);
assert.equal(unpackLevels(result.buffer.slice(result.byteOffset,result.byteOffset+result.length),source,MeshoptDecoder).size,parts.length);
const file=new URL('../public/art/lod/cozy-wardrobe.bin',import.meta.url);
if(process.argv.includes('--check'))assert.deepEqual(await readFile(file),result);
else await writeFile(file,result);
console.log({parts:parts.length,full:full/3,far:total/3,bytes:result.byteLength});
