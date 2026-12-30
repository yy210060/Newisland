import { BufferAttribute, BufferGeometry, DataTexture, Float32BufferAttribute, LinearFilter,
  LinearMipmapLinearFilter, RepeatWrapping, SphereGeometry, Vector3 } from 'three';

// The wardrobe has skin weights but no UVs. Project once in the bind pose so
// the fabric follows elbows and the highlights follow the head during turns.
const parts = new WeakMap(), swatches = new Map();
const tau = Math.PI * 2;
const clamp = t => Math.min(1,Math.max(0,t));
function swatch(kind) {
  if (swatches.has(kind)) return swatches.get(kind);
  const side = kind === 'face' ? 128 : 256;
  const pixels = new Uint8Array(side*side*4);
  const wave = x => Math.cos(tau*x);
  for (let i=0;i<side*side;i++) {
    const u=(i%side+.5)/side, v=(Math.floor(i/side)+.5)/side;
    let r=1,g=1,b=1;
    if (kind === 'face') {
      const x=Math.abs(u-.5), y=v-.318;
      const glow=clamp(1-((x-.279)/.118)**2-(y/.067)**2);
      const cheek=glow*glow*(3-2*glow);
      const under=clamp((.3-v)*2.5);
      g=1-.44*cheek-.085*under;
      b=1-.18*cheek-.044*under;
    } else if (kind === 'locks') {
      const line=u+.052*Math.sin(tau*v)+.007*Math.cos(2*tau*v);
      const sheen=.52+.48*wave(v*2+.18*wave(2*u));
      r=.78+.14*sheen+.058*wave(23*line)+.035*wave(47*line)+.025*wave(9*line);
      g=r*(.945+.035*sheen);
      b=r*(.90+.062*sheen);
    } else {
      const rib=.036*wave(52*u)+.055*wave(64*v+.3*wave(32*u));
      const course=Math.abs(v-.517);
      const diamond=Math.abs(2*((u*9)%1)-1)+course*10;
      const border=kind==='knit' && (Math.abs(course-.128)<.012 || Math.abs(diamond-.85)<.15);
      const band=kind==='jersey' && (Math.abs(v-.268)<.019 || Math.abs(v-.216)<.009);
      const jersey=kind==='sport'&&(Math.abs(v-.27)<.023 || Math.abs(v-.335)<.014 || Math.abs(u-.5)<.014);
      const plaid=kind==='check'&&((Math.floor(u*11)%2) !== (Math.floor(v*12)%2));
      const cloth=(jersey?.39:plaid?.60:border||band?.66:.898)+rib;
      r=g=b=cloth;
    }
    pixels[i*4]=Math.round(255*clamp(r));
    pixels[i*4+1]=Math.round(255*clamp(g));
    pixels[i*4+2]=Math.round(255*clamp(b));
    pixels[i*4+3]=255;
  }
  const map = new DataTexture(pixels,side,side);
  if(kind!=='face')map.wrapS=map.wrapT=RepeatWrapping;
  map.name='wardrobe-'+kind;
  map.generateMipmaps=true;
  map.minFilter=LinearMipmapLinearFilter;
  map.magFilter=LinearFilter;
  map.needsUpdate=true;
  swatches.set(kind,map);
  return map;
}

function project(base,kind) {
  const geo = new BufferGeometry();
  geo.index = base.index;
  geo.morphAttributes=base.morphAttributes;
  geo.morphTargetsRelative=base.morphTargetsRelative;
  for(const [name,attr] of Object.entries(base.attributes))geo.setAttribute(name,attr);
  const p=base.attributes.position;
  if(kind==='iris') {
    const colors=new Float32BufferAttribute(new Float32Array(p.count*3),3);
    for(let i=0;i<p.count;i++) {
      const glow=clamp((.835-p.getY(i))/.057);
      const hue=.46+2.55*glow*glow;
      colors.setXYZ(i,hue,hue*(.87+.13*glow),hue*.92);
    }
    return geo.setAttribute('color',colors);
  }
  const uv=new Float32BufferAttribute(new Float32Array(p.count*2),2);
  for(let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    if(kind==='face')uv.setXY(i,.5+x*2,(y-.6)*2);
    else if(kind==='locks')uv.setXY(i,.5+1.76*x+.72*z+.15*(y-.9),1.53*(y-.61));
    else uv.setXY(i,.5+x*2.36+z*.38,(y-.26)*2.52);
  }
  return geo.setAttribute('uv',uv);
}

// Preserve the original wrist and thumb. Shorten the mitten and blend four
// rounded fingertips into it, weighted to the same hand joint as the palm.
function hands(source) {
  const base=source.geometry, geo=new BufferGeometry();
  const tip=new SphereGeometry(1,7,4), count=base.attributes.position.count;
  const n=count+8*tip.attributes.position.count, indices=Array.from(base.index.array);
  for(const [name,attribute] of Object.entries(base.attributes)){
    const {itemSize,normalized}=attribute;
    const out=new BufferAttribute(new attribute.array.constructor(n*itemSize),itemSize,normalized);
    for(let i=0;i<count;i++)for(let k=0;k<itemSize;k++)out.setComponent(i,k,attribute.getComponent(i,k));
    geo.setAttribute(name,out);
  }
  const pos=geo.attributes.position, point=new Vector3();
  const {skinIndex,skinWeight,normal}=geo.attributes;
  let cursor=count;
  for(const side of [1,-1]){
    const joint=source.skeleton.bones.findIndex(b=>b.name===(side===1?'handL':'handR'));
    const local=source.skeleton.boneInverses[joint], world=local.clone().invert();
    for(let i=0;i<count;i++) {
      if(skinIndex.getX(i)!==joint)continue;
      point.fromBufferAttribute(pos,i).applyMatrix4(local);
      if(point.y<.03 || point.z>.046)continue;
      point.y=.03+(point.y-.03)*.63;
      point.applyMatrix4(world);
      pos.setXYZ(i,point.x,point.y,point.z);
    }
    for(const [finger,length] of [.021,.026,.028,.025].entries()){
      const shape=tip.clone().scale(.014,length,.0115).rotateZ(-side*.17)
        .translate(.005*side,.044+length*.78,(finger-1.5)*.020).applyMatrix4(world);
      for(const ix of shape.index.array)indices.push(cursor+ix);
      for(let i=0;i<shape.attributes.position.count;i++,cursor++){
        pos.copyAt(cursor,shape.attributes.position,i);
        point.fromBufferAttribute(shape.attributes.normal,i);
        normal.setXYZ(cursor,point.x,point.y,point.z);
        skinIndex.setXYZW(cursor,joint,0,0,0);
        skinWeight.setXYZW(cursor,1,0,0,0);
      }
      shape.dispose();
    }
  }
  tip.dispose();
  geo.setIndex(indices);
  return geo;
}

// Compress the iris and catchlight along an eyelid arc in bind space.
// Morph targets share both the skinning weights and the original shader.
// No GLB data, face height or per-person texture is changed.
function eyelid(base) {
  const geo=base.clone(),p=geo.attributes.position,shut=p.clone();
  for(let i=0;i<p.count;i++){
    const x=Math.abs(p.getX(i)), y=p.getY(i), z=p.getZ(i);
    shut.setY(i,.796+4.1*(x-.091)**2+(y-.806)*.13);
    shut.setZ(i,z+.006);
  }
  shut.name='blink';
  geo.morphAttributes.position=[shut];
  return geo;
}

export function wardrobePart(source,id,role) {
  const base=source.geometry;
  if(parts.has(base))return parts.get(base);
  const kind=role==='skin'&&id.startsWith('head_')?'face':
    role==='hair'&&id.startsWith('hair_')?'locks':role==='eyes'?'iris':
    role==='primary'&&id.startsWith('top_')?(id==='top_sweater'?'knit':id==='top_chef'?'linen':'jersey'):null;
  const result={
    geometry:kind?project(base,kind):role==='skin'&&id.startsWith('body_')?hands(source):base,
    kind, map:kind && kind!=='iris' ? swatch(kind) : null
  };
  if(id.startsWith('head_') && ['eyes','fix_white','fix_dark'].includes(role))
    result.geometry=eyelid(result.geometry);
  parts.set(base,result);
  return result;
}

export function shadeWardrobe(material,part,role) {
  if(part.map)material.map=part.map;
  if(role==='skin'){
    material.emissive.copy(material.color).multiplyScalar(.18);
    material.roughness=.79;
  } else if(part.kind==='locks'){
    material.color.multiplyScalar(1.29);
    material.roughness=.57;
    material.emissive.copy(material.color).multiplyScalar(.07);
  } else if(role==='eyes'){
    material.vertexColors=true;
    material.roughness=.31;
    material.emissive.copy(material.color).multiplyScalar(.08);
  } else if(part.map) material.roughness=.92;
}

export function shirtPattern(material,top){
  if(top==='jersey')material.map=swatch('sport');
  else if(top==='cardigan')material.map=swatch('check');
}
