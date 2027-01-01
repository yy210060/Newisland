import {BufferGeometry,FrontSide} from 'three';

const cached=new WeakMap();
function upright(m,i=0){
  // Translation, yaw and positive scaling only. Reject tipped, inverted or
  // reflected transforms, even if just one instance in the batch is tilted.
  return m[i+1]===0&&m[i+4]===0&&m[i+6]===0&&m[i+9]===0&&m[i+5]>0&&
    m[i]*m[i+10]-m[i+2]*m[i+8]>0;
}

// In a shadowless above-water orthographic overview the downward caps are
// always back-facing, through the full 360° of camera rotation. Exclude
// these triangles before vertex shading instead of after vertex shading.
export function topView(batch,source){
  return batch.userData.districtBatch===.025 ? uprightView(batch,source) : source;
}

export function uprightView(batch,source){
  if(batch.material.side!==FrontSide||
    batch.material.transparent||!upright(batch.matrixWorld.elements))return source;
  const transforms=batch.instanceMatrix.array;
  for(let i=0;i<batch.count;i++)if(!upright(transforms,16*i))return source;
  if(cached.has(source))return cached.get(source);
  const {normal}=source.attributes;
  const keys=source.index.array,indices=[];
  for(let i=0;i<keys.length;i+=3){
    if(normal.getY(keys[i])===-1&&normal.getY(keys[i+1])===-1&&normal.getY(keys[i+2])===-1)continue;
    indices.push(keys[i],keys[i+1],keys[i+2]);
  }
  if(indices.length===keys.length||!indices.length)return source;
  const view=new BufferGeometry();
  for(const [key,attr] of Object.entries(source.attributes))view.setAttribute(key,attr);
  view.setIndex(indices);
  view.boundingBox=source.boundingBox;
  view.boundingSphere=source.boundingSphere;
  cached.set(source,view);
  return view;
}
