import {
  BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute,
  InstancedMesh, ShaderChunk, Sphere
} from 'three';
import {treeMeshes} from './land-trees.js';

const cell=value=>Math.floor(value/176+.5);
function skipPicking(){}

// instanceMatrix stays in the planting's original local coordinates. This
// preserves the species seed, frost line and all branch-relative movement.
// The gust front samples the world site, before applying wind displacement.
function groveMaterial(source,bamboo){
  const material=source.clone();
  const key=source.customProgramCacheKey();
  material.customProgramCacheKey=()=>key+(bamboo?'-grove-bamboo-v1':'-grove-v1');
  if(bamboo)material.side=DoubleSide;
  material.onBeforeCompile=function(shader,renderer){
    source.onBeforeCompile.call(this,shader,renderer);
    shader.vertexShader='attribute vec3 groveOffset;\n'+shader.vertexShader
      .replace('modelMatrix * instanceMatrix[3]',
        'modelMatrix * vec4(instanceMatrix[3].xyz + groveOffset, 1.0)')
      .replace('mvPosition = modelViewMatrix * mvPosition;',
        'mvPosition.xyz += groveOffset;\n  mvPosition = modelViewMatrix * mvPosition;')
      .replace('#include <worldpos_vertex>',ShaderChunk.worldpos_vertex.replace(
        'worldPosition = instanceMatrix * worldPosition;',
        'worldPosition = instanceMatrix * worldPosition;\n  worldPosition.xyz += groveOffset;'));
    if(bamboo){
      // The original reversed index triplets use the same vertex normals
      // on both sides. Retain that lighting when removing their duplicates.
      shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
        ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;',''));
    }
  };
  return material;
}

export function packGroves(entries,blocks,sources){
  const groups=new Map(),materials=new Map();
  for(const mesh of entries){
    if(!mesh.material.userData.groveFoliage||!mesh.instanceColor||!mesh.count||
       !mesh.boundingSphere||mesh.material.transparent||mesh.userData.sliding)continue;
    const m=mesh.matrixWorld.elements;
    const key=[cell(m[12]),cell(m[14]),mesh.geometry.id,mesh.material.id,
      +mesh.receiveShadow,mesh.renderOrder].join('/');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(mesh);
  }
  const sphere=new Sphere();
  for(const group of groups.values()){
    const first=group[0],shape=first.geometry,bamboo=shape===treeMeshes.bamboo;
    if(group.length===1&&!bamboo)continue;
    const count=group.reduce((sum,m)=>sum+m.count,0);
    const key=first.material.id+':'+bamboo;
    if(!materials.has(key))materials.set(key,groveMaterial(first.material,bamboo));
    const geometry=new BufferGeometry(),offsets=new Float32Array(count*3);
    for(const [name,attr] of Object.entries(shape.attributes))geometry.setAttribute(name,attr);
    geometry.setIndex(bamboo?new BufferAttribute(shape.index.array.slice(0,shape.index.count/2),1):shape.index);
    geometry.setAttribute('groveOffset',new InstancedBufferAttribute(offsets,3));
    geometry.boundingBox=shape.boundingBox;
    geometry.boundingSphere=shape.boundingSphere;
    const grove=new InstancedMesh(geometry,materials.get(key),count);
    grove.userData.grove=true;
    grove.instanceColor=new InstancedBufferAttribute(new Float32Array(count*3),3);
    grove.receiveShadow=first.receiveShadow;
    grove.renderOrder=first.renderOrder;
    grove.boundingSphere=new Sphere();
    grove.raycast=skipPicking;
    let start=0;
    for(const mesh of group){
      const m=mesh.matrixWorld.elements,matrices=mesh.instanceMatrix.array;
      grove.instanceMatrix.array.set(matrices.subarray(0,mesh.count*16),start*16);
      grove.instanceColor.array.set(mesh.instanceColor.array.subarray(0,mesh.count*3),start*3);
      let height=0;
      for(let i=0;i<mesh.count;i++){
        const p=(start+i)*3,j=i*16;
        offsets[p]=m[12];offsets[p+1]=m[13];offsets[p+2]=m[14];
        height=Math.max(height,Math.hypot(matrices[j+4],matrices[j+5],matrices[j+6]));
      }
      sphere.copy(mesh.boundingSphere).applyMatrix4(mesh.matrixWorld);
      sphere.radius+=.55+.18*height;
      grove.boundingSphere.union(sphere);
      sources.add(mesh);
      start+=mesh.count;
    }
    blocks.add(grove);
  }
}
