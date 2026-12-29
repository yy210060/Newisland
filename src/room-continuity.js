import {Group,InstancedMesh,Matrix4,MeshLambertMaterial} from 'three';
import {placesById} from './places.js';
import {groundById} from './islands.js';
import {windowRooms,roomFittings} from './room-fittings.js';

function discard(group){
  if(!group)return;
  group.removeFromParent();
  group.traverse(m=>{if(m.isInstancedMesh)m.dispose();});
}

// Move a temporary copy of the original shell as the camera comes indoors.
// The permanent exterior, its door sensors, and shared materials stay intact.
function reveal(room,exterior){
  const cover=new Group();
  cover.name='opening-facade';
  const material=new MeshLambertMaterial({transparent:true,depthWrite:false});
  const batches=[],local=new Matrix4(),m=new Matrix4();
  const floor=room.userData.floorHeight;
  room.updateWorldMatrix(true,false);
  exterior.updateWorldMatrix(true,true);
  const inverse=room.matrixWorld.clone().invert();
  for(const source of exterior.children){
    if(!source.isInstancedMesh||source.userData.nightLight)continue;
    local.multiplyMatrices(inverse,source.matrixWorld);
    const mesh=new InstancedMesh(source.geometry,material,source.count);
    mesh.instanceColor=source.instanceColor?.clone()??null;
    mesh.frustumCulled=false;
    mesh.raycast=()=>{};
    const parts=[];
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,m);
      m.premultiply(local);
      mesh.setMatrixAt(i,m);
      const x=m.elements[12],y=m.elements[13],z=m.elements[14];
      const above=y>floor+1.55;
      parts.push({x,y,z,dx:above?0:Math.sign(x)*.57,dz:above?0:Math.sign(z)*.63,dy:above?1.3:.06});
    }
    batches.push({mesh,parts});
    cover.add(mesh);
  }
  room.add(cover);
  function finish(){
    room.removeEventListener('removed',finish);
    discard(cover);
    material.dispose();
  }
  room.addEventListener('removed',finish);
  return elapsed=>{
    if(elapsed>=.62){finish();return false;}
    const t=elapsed/.62, lift=t*t*(3-2*t);
    material.opacity=.96*(1-lift);
    for(const {mesh,parts} of batches){
      const out=mesh.instanceMatrix.array;
      for(let i=0;i<parts.length;i++){
        const p=parts[i],k=i*16;
        out[k+12]=p.x+p.dx*lift;
        out[k+13]=p.y+p.dy*lift;
        out[k+14]=p.z+p.dz*lift;
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
    return true;
  };
}

export function roomContinuity(landmarks){
  const sites=new Map();
  landmarks.traverse(group=>{
    const place=placesById.get(group.userData.exterior);
    if(!group.isGroup||!place?.interior||!group.children.some(c=>c.isInstancedMesh))return;
    const island=groundById.get(place.island);
    sites.set(place.id,{group,place,x:island.x+place.local[0],z:island.z+place.local[1]});
  });
  let current,facade,display,opening,fittings,entered=0;
  function preview(point,scale,phone,enabled){
    let nearest;
    const zoom=phone?3.65:2.95;
    if(enabled&&scale>=zoom-(facade?.group.visible ? .32 : 0)){
      let best=phone?100:169;
      for(const site of sites.values()){
        if(!site.group.visible)continue;
        const distance=(point.x-site.x)**2+(point.z-site.z)**2-(site===facade?3:0);
        if(distance<best){nearest=site;best=distance;}
      }
    }
    if(facade===nearest)return;
    discard(display);
    facade=nearest;
    display=nearest&&windowRooms(nearest.group,nearest.place);
  }
  function update(room,point,scale,seconds,night,still,phone,enabled=true){
    preview(point,scale,phone,enabled&&!room);
    if(current!==room){
      const old=current?.userData;
      current=room;
      fittings=opening=null;
      entered=seconds;
      const site=room&&sites.get(room.userData.cutaway);
      if(!site)return;
      const same=old?.cutaway===site.place.id;
      if(!still&&!same&&!room.userData.occupant)opening=reveal(room,site.group);
      fittings=roomFittings(room,site.place,same?old.staffFloor:undefined);
    }
    const elapsed=Math.max(0,seconds-entered);
    if(opening&&!opening(still?Infinity:elapsed))opening=null;
    fittings?.(elapsed,seconds,night,still);
  }
  return {update};
}
