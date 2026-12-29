import {Group,InstancedBufferAttribute,InstancedMesh,Matrix4,Mesh,Sphere} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const identity=new Matrix4();
function noRaycast(){}

function append(map,key,part){
  const list=map.get(key);
  if(list)list.push(part);
  else map.set(key,[part]);
}

// Combine only stationary, opaque pieces drawn in the exact same local
// coordinate system. The vertex attributes and instance transforms arrive
// in the GPU unchanged. Door leaves, windows, flags and foliage stay separate.
function districtDrawing(district,rendering){
  const parts=new Map();
  const area=district.userData.area;
  function add(mesh){
    if(!mesh.isInstancedMesh||!mesh.instanceColor||!mesh.boundingSphere||
      !mesh.userData.districtBatch||mesh.userData.districtBatch>.1||
      mesh.material.transparent||mesh.userData.sliding||!mesh.visible||!mesh.frustumCulled||
      !mesh.matrixWorld.equals(district.matrixWorld))return;
    append(parts,[mesh.geometry.id,mesh.material.id,+mesh.castShadow,+mesh.receiveShadow].join(':'),mesh);
  }
  for(const part of district.children){
    if(part.isGroup&&part.visible)part.children.forEach(add);
    else add(part);
  }
  for(const sources of parts.values()){
    if(sources.length<2)continue;
    const first=sources[0],count=sources.reduce((n,m)=>n+m.count,0);
    // Keep large structures independently cullable along a street edge.
    const vertices=(first.geometry.index??first.geometry.attributes.position).count;
    if(count*vertices>2048*3)continue;
    const draw=new InstancedMesh(first.geometry,first.material,count);
    draw.instanceColor=new InstancedBufferAttribute(new Float32Array(count*3),3);
    draw.castShadow=first.castShadow;
    draw.receiveShadow=first.receiveShadow;
    draw.userData.districtBatch=first.userData.districtBatch;
    draw.matrixAutoUpdate=false;
    draw.matrix.copy(district.matrix);
    draw.raycast=noRaycast;
    draw.boundingSphere=new Sphere();
    let next=0;
    for(const mesh of sources){
      draw.boundingSphere.union(mesh.boundingSphere);
      draw.instanceMatrix.array.set(mesh.instanceMatrix.array,next*16);
      draw.instanceColor.array.set(mesh.instanceColor.array,next*3);
      next+=mesh.count;
      // Keep the original parents and IDs for picking and interior reveals.
      // Mobile visibility tests belong to the render copy on the map.
      delete mesh.userData.districtBatch;
      mesh.intersectsFrustum=original;
    }
    draw.userData.batchArea=area;
    rendering.add(draw);
  }
  function original(frustum){
    return (!rendering.visible||rendering.userData.openArea===area)&&frustum.intersectsObject(this);
  }
}

// Each bridge has its own paint. Join only the two side rails sharing that
// finish, with no vertex welding, UV change or recomputation of normals.
function joinRailings(bridges){
  const rails=new Map();
  for(const part of bridges.children){
    if(part.name||!part.isMesh||part.isInstancedMesh||!part.receiveShadow||part.castShadow||
      part.geometry.type!=='BufferGeometry'||part.material.transparent)continue;
    part.updateMatrix();
    if(part.matrix.equals(identity))append(rails,part.material,part);
  }
  for(const [paint,parts] of rails){
    if(parts.length<2)continue;
    const rail=new Mesh(mergeGeometries(parts.map(p=>p.geometry)),paint);
    rail.name='bridge-railings';
    rail.receiveShadow=true;
    bridges.remove(...parts);
    bridges.add(rail);
  }
}

// Consolidate repeated structural supports within one parent. Materials,
// including their original colour, are shared rather than re-created.
function staticPosts(group){
  const sets=new Map();
  for(const mesh of group.children){
    if(!mesh.isMesh||mesh.name||mesh.isInstancedMesh||mesh.material.transparent||
      mesh.receiveShadow||mesh.castShadow||!mesh.visible||mesh.userData.nightLight)continue;
    if(!['BoxGeometry','CylinderGeometry'].includes(mesh.geometry.type))continue;
    append(sets,[mesh.material.id,mesh.geometry.id].join(':'),mesh);
  }
  for(const set of sets.values()){
    if(set.length<2)continue;
    const mesh=new InstancedMesh(set[0].geometry,set[0].material,set.length);
    set.forEach((part,i)=>{part.updateMatrix();mesh.setMatrixAt(i,part.matrix);});
    mesh.computeBoundingSphere();
    group.remove(...set);
    group.add(mesh);
  }
}

// Called once after landmarks.updateMatrixWorld(true), before setting up the
// mobile culler. Supports can be disabled to compare transformed primitives.
export function staticBatches(landmarks,bridges,transit,{supports=true}={}){
  const drawing=new Group();
  drawing.name='district-drawing';
  for(const district of landmarks.children){
    if(district.isGroup&&district.userData.area)districtDrawing(district,drawing);
  }
  landmarks.add(drawing);
  joinRailings(bridges);
  if(supports){
    staticPosts(bridges);
    const railway=transit.infrastructure.children.find(g=>g.children.some(c=>c.userData.railFacility));
    if(railway){
      staticPosts(railway);
      for(const stop of railway.children)if(stop.userData.railFacility)staticPosts(stop);
    }
    for(const stop of transit.infrastructure.children){
      if(stop.name.startsWith('shuttle-stop-'))staticPosts(stop);
    }
    // The boats move as a group. Only their rigid window, sill and railing
    // parts share transforms. Sail cloth, wakes and lights stay independent.
    for(const id of ['sail','ferry'])staticPosts(transit.moving.get(id));
  }
  // The room and island cutaways selectively hide surfaces. Use the original
  // groups in these modes, including the independent cutaway at the school.
  // A walk-in replaces only a single district. Keep every other district's
  // opaque draw calls merged and change visibility only when crossing areas.
  return (enabled,openArea=null)=>{
    drawing.visible=enabled;
    if((drawing.userData.openArea??null)===openArea)return;
    drawing.userData.openArea=openArea;
    for(const draw of drawing.children)draw.visible=draw.userData.batchArea!==openArea;
  };
}
