// A sidecar contains only triangle indices. It never replaces the artwork,
// materials, transform hierarchy, hit targets or the authored near geometry.
const available=typeof __ATLAS_LOD_VERSIONS__==='undefined'?{}:__ATLAS_LOD_VERSIONS__;
const originals=typeof __ATLAS_ART_VERSIONS__==='undefined'?{}:__ATLAS_ART_VERSIONS__;
const pending=new Map(),parts=new WeakMap(),models=new WeakMap();
let revision=0;

export function unpackLevels(buffer,source,decoder){
  const headerSize=new DataView(buffer).getUint32(0,true);
  if(headerSize>65536)throw Error('Invalid model header');
  const header=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,headerSize)));
  if(header.version!==1 || header.source!==source)throw Error('Stale model levels');
  const data=new Uint8Array(buffer,headerSize+4);
  const entries=new Map();
  for(const {mesh,primitive,vertices,indices,mid,far} of header.parts){
    const unpack=([start,size,count])=>{
      if(![start,size,count,vertices,indices].every(Number.isSafeInteger)||
         count<=0||count%3||count>=indices||count>2000000||
         start<0||size<1||start+size>data.length)throw Error('Invalid model range');
      const result=vertices>65535?new Uint32Array(count):new Uint16Array(count);
      decoder.decodeIndexBuffer(new Uint8Array(result.buffer),count,result.BYTES_PER_ELEMENT,data.subarray(start,start+size));
      for(const vertex of result)if(vertex>=vertices)throw Error('Invalid model vertex');
      return result;
    };
    entries.set(mesh+':'+primitive,{vertices,indices,far:unpack(far),mid:mid?unpack(mid):null});
  }
  return entries;
}

// Run after the GLB, sharing Three's existing decoder. An older cached pack,
// a data-saving connection, or any failed fetch falls back to the original.
export function loadLevels(name){
  if(!Object.hasOwn(available,name)||typeof document==='undefined'||navigator.connection?.saveData)return;
  if(!pending.has(name)){
    const url='/art/lod/'+name+'.bin?v='+available[name];
    pending.set(name,Promise.all([
      fetch(url,{priority:'low'}).then(r=>{if(!r.ok)throw Error(r.status);return r.arrayBuffer();}),
      import('three/addons/libs/meshopt_decoder.module.js')
    ]).then(async ([buffer,{MeshoptDecoder}])=>{
      await MeshoptDecoder.ready;
      return unpackLevels(buffer,originals[name],MeshoptDecoder);
    }).catch(()=>null));
  }
  return pending.get(name);
}

export const primitiveKey=geometry=>parts.get(geometry);

export function rememberPrimitives(name,scene,parser){
  if(!Object.hasOwn(available,name))return;
  scene.traverse(node=>{
    if(!node.isMesh)return;
    const ref=parser.associations.get(node);
    if(ref?.meshes!=null)parts.set(node.geometry,ref.meshes+':'+ref.primitives);
  });
}

export function watchProp(name,root,invalidate){
  if(name==='cozy-wardrobe')return;
  loadLevels(name)?.then(levels=>{
    if(!levels)return;
    const meshes=[];
    root.traverse(node=>{
      if(!node.isMesh||node.isSkinnedMesh)return;
      const geo=node.geometry,record=levels.get(parts.get(geo));
      if(!record||record.vertices!==geo.attributes.position.count||record.indices!==geo.index?.count)return;
      meshes.push({node,geo,record});
    });
    if(meshes.length){
      models.set(root,{meshes,level:'full'});
      revision++;
      invalidate?.();
    }
  });
}

export function modelRegistry(scene){
  const visible=[];
  let seen=0;
  return ()=>{
    if(seen!==revision){
      seen=revision;
      visible.length=0;
      scene.traverse(node=>{const item=models.get(node);if(item)visible.push(item);});
    }
    return visible;
  };
}
