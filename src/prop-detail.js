import { BufferAttribute, BufferGeometry } from 'three';
import { modelRegistry } from './model-levels.js';

const shared=new WeakMap();
// Preserve the original conservative bounds (also used for picking). Each
// train carriage references the same two index buffers, including its UVs,
// hard edges and baked vertex normals, without cloning its vertex arrays.
export function indexedLevel(full,indices){
  if(!indices)return full;
  if(shared.has(indices))return shared.get(indices);
  const geo=new BufferGeometry();
  for(const [key,attr] of Object.entries(full.attributes))geo.setAttribute(key,attr);
  geo.setIndex(new BufferAttribute(indices,1));
  geo.boundingBox=full.boundingBox;
  geo.boundingSphere=full.boundingSphere;
  shared.set(indices,geo);
  return geo;
}

export function propLevel(scale,previous,force){
  if(force||scale>=(previous==='full'?1.95:2.18))return 'full';
  return scale<(previous==='far'?1.36:1.19)?'far':'mid';
}

export function propDetail(scene){
  const collect=modelRegistry(scene);
  return (scale,force)=>{
    for(const item of collect()){
      const level=propLevel(scale,item.level,force);
      if(item.level===level)continue;
      for(const {node,geo,record} of item.meshes)node.geometry=indexedLevel(geo,record[level]);
      item.level=level;
    }
  };
}
