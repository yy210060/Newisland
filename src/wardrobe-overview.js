import {BufferAttribute,BufferGeometry,DoubleSide,Mesh,MeshStandardMaterial,SkinnedMesh,Vector3} from 'three';
import {primitiveKey} from './model-levels.js';

// A resident is just a few pixels tall at map scale. Keep the live skeleton
// and the actual set of garments. Sample their bind-space swatches into the
// vertex colours of a single draw, instead of 15–30 tiny material passes.
const finish=new MeshStandardMaterial({vertexColors:true,roughness:.83,side:DoubleSide});
const tones=new WeakMap(),surface=new WeakMap();
const channel=['r','g','b'];

function swatch(map){
  if(!map)return null;
  if(tones.has(map))return tones.get(map);
  const {data,width,height}=map.image;
  const colors=new Float32Array(8*8*3);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const j=3*(Math.floor(y*8/height)*8+Math.floor(x*8/width));
    for(let k=0;k<3;k++)colors[j+k]+=data[4*(y*width+x)+k]*64/(width*height*255);
  }
  tones.set(map,colors);
  return colors;
}

// Keep the GLB primitive key even when the close-up mesh has generated
// fingertips, projected UVs, or hair shaped under a custom hat.
export function tagGarment(mesh,source){
  surface.set(mesh,primitiveKey(source.geometry));
}

function repaint(overview){
  for(const part of overview.tints){
    const {material,previous,factors,start}=part;
    if(material.color.equals(previous))continue;
    previous.copy(material.color);
    const attr=overview.draw.geometry.attributes.color;
    for(let i=0;i<factors.length;i+=3)attr.setXYZ(start+i/3,
      factors[i]*previous.r,factors[i+1]*previous.g,factors[i+2]*previous.b);
    attr.needsUpdate=true;
  }
}

export function mergeOutfit(rig,levels){
  const originals=rig.model.children.filter(m=>m.isSkinnedMesh);
  const first=originals[0];
  if(!first||!originals.every(m=>m.skeleton===first.skeleton&&m.bindMatrix.equals(first.bindMatrix)&&
    m.matrix.equals(first.matrix)&&m.geometry.index&&(m.visible||rig.eyelids.includes(m))))return null;
  const parts=[];
  let n=0,count=0;
  for(const mesh of originals){
    const geo=mesh.geometry,entry=levels.get(surface.get(mesh));
    const {position,normal,skinIndex,skinWeight}=geo.attributes;
    if(!normal||!skinIndex||!skinWeight)return null;
    if(entry&&(entry.indices!==geo.index.count||entry.vertices!==position.count))return null;
    const indices=entry?.far??geo.index.array;
    const lookup=new Int32Array(position.count).fill(-1),used=[];
    for(const i of indices)if(lookup[i]<0){lookup[i]=n++;used.push(i);}
    count+=indices.length;
    parts.push({mesh,indices,lookup,used});
  }
  if(n>=65536)return null;
  const geometry=new BufferGeometry();
  function attribute(key,type,size,normalized=false){
    const attr=new BufferAttribute(new type(n*size),size,normalized);
    geometry.setAttribute(key,attr);
    return attr;
  }
  const pos=attribute('position',Float32Array,3),normal=attribute('normal',Int8Array,3,true);
  const joint=attribute('skinIndex',Uint8Array,4),weight=attribute('skinWeight',Uint8Array,4,true);
  const color=attribute('color',Float32Array,3),faces=new Uint16Array(count);
  const v=new Vector3(),tints=[];
  let cursor=0,offset=0;
  for(const {mesh,indices,lookup,used} of parts){
    const g=mesh.geometry,a=g.attributes,m=mesh.material,paint=swatch(m.map);
    const live=rig.shirts.includes(m);
    const factors=live?new Float32Array(used.length*3):null;
    if(live)tints.push({material:m,previous:m.color.clone(),factors,start:cursor});
    for(const ix of indices)faces[offset++]=lookup[ix];
    for(let i=0;i<used.length;i++,cursor++){
      const ix=used[i];
      // Bake only the chosen body-fit morph, never a transient eyelid pose.
      if(mesh.morphTargetInfluences&&mesh.morphTargetDictionary?.blink==null)
        Mesh.prototype.getVertexPosition.call(mesh,ix,v);
      else v.fromBufferAttribute(a.position,ix);
      pos.setXYZ(cursor,v.x,v.y,v.z);
      normal.setXYZ(cursor,a.normal.getX(ix),a.normal.getY(ix),a.normal.getZ(ix));
      for(let k=0;k<4;k++){
        joint.setComponent(cursor,k,a.skinIndex.getComponent(ix,k));
        weight.setComponent(cursor,k,a.skinWeight.getComponent(ix,k));
      }
      const u=paint?a.uv.getX(ix):0,w=paint?a.uv.getY(ix):0;
      const j=3*((Math.floor(u*8)&7)+(Math.floor(w*8)&7)*8);
      for(let k=0;k<3;k++){
        const shade=(paint?paint[j+k]:1)*(a.color?a.color.getComponent(ix,k):1);
        if(live)factors[3*i+k]=shade;
        color.setComponent(cursor,k,shade*m.color[channel[k]]+m.emissive[channel[k]]);
      }
    }
  }
  geometry.setIndex(new BufferAttribute(faces,1));
  const draw=new SkinnedMesh(geometry,finish);
  draw.name='overview-outfit';
  draw.position.copy(first.position);draw.quaternion.copy(first.quaternion);draw.scale.copy(first.scale);
  draw.bind(first.skeleton,first.bindMatrix);
  draw.frustumCulled=false; // The resident's padded sphere already handles culling.
  draw.visible=false;
  rig.model.add(draw);
  return {originals,draw,tints};
}

export function outfitView(rig,levels,far){
  if(far&&levels&&rig.overview===undefined)rig.overview=mergeOutfit(rig,levels);
  const layer=rig.overview;
  if(!layer||layer.draw.visible===far)return;
  for(const part of layer.originals)part.visible=!far;
  layer.draw.visible=far;
  if(far)repaint(layer);
  else for(const eye of rig.eyelids)eye.visible=eye.morphTargetInfluences[0]<.84||eye.material.userData.palette!=='fix_white';
}

export function repaintOutfit(rig){
  if(rig.overview?.draw.visible)repaint(rig.overview);
}
