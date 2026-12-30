import {Box3,Color,Group,InstancedMesh,MathUtils,Matrix4} from 'three';
import {places,buildingAccess} from './places.js';
import {groundById} from './islands.js';
import {makeInterior,buildingKit} from './models.js';
import {interiorShell} from './interior-art.js';
import {setNightLights} from './night-lighting.js';
import {groundHeight} from './okinawa.js';

import {glassPane,releaseRoomPart} from './walk-sign.js';
import {entranceFinish} from './walk-front.js';

const margin=.155,headroom=1.86;
export const walkRooms=places.filter(p=>p.interior&&p.id!=='campus').map(place=>{
  const island=groundById.get(place.island);
  const {local:[cx,cz],size:[w,d]}=interiorShell(place);
  const [x,y,z]=buildingAccess(place).door;
  const floor=place.island==='okinawa'?Math.max(y,groundHeight(...place.local)+.05):y;
  const dx=x-cx;
  return {place,island,w,d,x:island.x+cx,z:island.z+cz,dx,floor,
    half:Math.min(.69,w/2-Math.abs(dx)-.13),front:z-cz,
    landing:{x:island.x+x,z:island.z+z+.15,y:floor,area:island.id,heading:0}};
});
const byArea=new Map();
for(const room of walkRooms){
  if(!byArea.has(room.island.id))byArea.set(room.island.id,[]);
  byArea.get(room.island.id).push(room);
}

// Retain the original upper storeys, rooftops and towers. Copy instance
// transforms only; never edit the resident doors or the map's pick meshes.
function upperStoreys(exterior,room,root){
  const m=new Matrix4(),basis=new Matrix4(),bounds=new Box3(),colour=new Color();
  exterior.updateWorldMatrix(true,true);
  const cut=room.floor+headroom;
  for(const source of exterior.children){
    if(!source.isInstancedMesh||!source.instanceColor||source.userData.nightLight)continue;
    basis.makeTranslation(-room.x,0,-room.z).multiply(source.matrixWorld);
    const geometry=source.geometry;
    if(!geometry.boundingBox)geometry.computeBoundingBox();
    let mesh;
    for(let i=0;i<source.count;i++){
      source.getMatrixAt(i,m);m.premultiply(basis);
      bounds.copy(geometry.boundingBox).applyMatrix4(m);
      if(bounds.max.y<cut+.025)continue;
      if(bounds.min.y<cut){
        if(Math.abs(m.elements[5])<.1||Math.abs(m.elements[6])>.001)continue;
        const crop=cut-bounds.min.y;
        m.elements[13]+=crop*.5;
        m.elements[5]*=(bounds.max.y-cut)/(bounds.max.y-bounds.min.y);
      }
      if(!mesh){
        mesh=new InstancedMesh(geometry,source.material,source.count);
        mesh.count=0;
        mesh.receiveShadow=mesh.castShadow=true;
        root.add(mesh);
      }
      mesh.setMatrixAt(mesh.count,m);source.getColorAt(i,colour);mesh.setColorAt(mesh.count++,colour);
    }
  }
}

function fit(room,exterior){
  const {place,island,w,d,floor,dx,half}=room;
  const fixtures=[];
  const interior=makeInterior({...place,walking:true},island,0,[],null,fixtures);
  interior.name='walk-in-'+place.id;
  interior.userData.walkLeaf=true;
  for(const {group} of interior.userData.cutWalls)group.visible=false;
  upperStoreys(exterior,room,interior);
  const k=buildingKit(true),front=d/2;
  const wood=place.model.startsWith('village-');
  const trim=wood?'#814836':place.color;
  const box=(x,y,z,a,b,c,col,mat='timber')=>k.part('box',x,floor+y,z,a,b,c,col,0,0,mat);
  box(0,headroom+.06,0,w+.17,.12,d+.22,trim,'stone');
  box(0,headroom-.012,0,w,.029,d,'#faefd4');
  for(let i=0;i<Math.ceil(w/2.5);i++){
    const x=(i+.5)*w/Math.ceil(w/2.5)-w*.5;
    box(x,1.80,0,.84,.08,.21,'#8c775e','metal');
    box(x,1.75,0,.78,.025,.17,'#fff2cc');
    k.lamp(x,floor+1.73,0,.76,.018,.16,'#ffe3ab');
  }
  box(0,.93,-front,w,headroom,.105,'#ebdcc0','concrete');
  for(const side of [-1,1]){
    const x=side*w*.5;
    for(const [y,h] of [[.33,.66],[1.755,.21]])box(x,y,0,.11,h,d,'#eee0c7','concrete');
    box(x,1.15,0,.035,1.01,d,wood?'#9caf9e':'#9fbccc','glass');
    for(const z of [-front,0,front])box(x,.93,z,.138,headroom,.10,trim);
    box(x,.66,0,.17,.045,d,trim);
    const jamb=dx+side*half, span=Math.abs(x-jamb),center=(x+jamb)*.5;
    box(center,.93,front,span,headroom,.094,'#eee0c7','concrete');
    box(center,.215,front-.05,span,.43,.036,trim);
    if(span>.44){
      const count=Math.ceil(span/1.15),width=span/count;
      for(let i=0;i<count;i++){
        const u=jamb+side*width*(i+.5);
        box(u,1,front+.055,width-.075,.98,.071,trim);
        box(u,1,front+.096,width-.15,.85,.027,'#598289','glass');
        box(u,.52,front+.113,width-.046,.054,.105,'#fff1d2');
        box(u,1.18,front+.117,width-.09,.037,.045,'#e3c896');
        k.lamp(u,floor+1,front+.115,width-.185,.8,.01,'#ffe6af');
      }
    }
    box(jamb,.85,front,.079,1.7,.19,trim);
  }
  box(dx,1.768,front,half*2+.2,.19,.24,trim);
  box(dx,1.68,front+.09,half*2+.23,.027,.26,'#deb461','metal');
  box(dx,.01,front+.136,half*2,.025,.43,'#b3a186','stone');
  entranceFinish(room,interior,k,box,trim);
  interior.add(k.build());
  const leaves=[-1,1].map(side=>{
    const frame=buildingKit();
    for(const sign of [-1,1]){
      frame.part('box',sign*(half/2-.018),.817,0,.036,1.635,.038,trim);
      frame.part('box',0,.825+sign*.78,0,half,.073,.039,trim);
    }
    frame.part('box',0,.86,0,half,.048,.046,'#ffce72');
    frame.part('box',-side*(half/2-.09),.741,.036,.03,.29,.06,'#dcc195',0,0,'metal');
    const leaf=frame.build();
    glassPane(leaf,half-.036,1.49,.823);
    leaf.position.set(side*half/2,floor,front-.022);
    interior.add(leaf);
    return leaf;
  });
  const solids=fixtures.filter(([, ,a,b,bottom])=>a>.027&&b>.027&&bottom<.69);
  return {interior,leaves,solids};
}
function blocked(solids,x,z){
  for(const [u,v,w,d] of solids){
    const a=Math.max(0,Math.abs(x-u)-w*.5),b=Math.max(0,Math.abs(z-v)-d*.5);
    if(a*a+b*b<margin*margin)return true;
  }
  return false;
}

export function createWalkRooms(landmarks,street){
  let active,model,exterior,inside,lit;
  function clear(){
    inside=undefined;
    if(!model)return;
    exterior.visible=true;
    model.interior.removeFromParent();
    model.interior.getObjectByName('room-shade')?.removeFromParent();
    model.interior.traverse(releaseRoomPart);
    active=model=exterior=undefined;
  }
  function update(feet,area,night){
    if(!feet||!landmarks){clear();return;}
    let next,dist=Infinity;
    for(const r of byArea.get(area)??[]){
      const u=feet.x-r.x,v=feet.z-r.z;
      if(Math.abs(feet.y-r.floor)>.52)continue;
      if(active===r&&Math.abs(u)<r.w/2+.04&&v>=-r.d/2&&v<=r.d/2+.25){next=r;break;}
      const delta=Math.hypot(u-r.dx,v-r.front)-(r===active ? .55 : 0);
      if(delta<dist&&delta<3.35&&v>r.d/2-.3){next=r;dist=delta;}
    }
    if(next!==active){
      clear();
      if(!next)return;
      const district=landmarks.children.find(n=>n.userData.area===area);
      exterior=district?.children.find(n=>n.isGroup&&n.userData.exterior===next.place.id&&n.userData.place===next.place.id);
      if(!exterior)return;
      active=next;
      model=fit(next,exterior);
      exterior.visible=false;
      landmarks.add(model.interior);
      lit=undefined;
    }
    if(!active)return;
    if(lit!==night){lit=night;setNightLights(model.interior,!!night);}
    const {x,z,dx,half,d,w,floor}=active;
    const u=feet.x-x,v=feet.z-z;
    const gap=1-MathUtils.smoothstep(Math.hypot(u-dx,(v-d/2)*.77),half+.22,half+1.14);
    for(const [i,leaf] of model.leaves.entries())leaf.position.x=(i?1:-1)*half*(.5+gap);
    inside=Math.abs(u)<w/2&&v>=-d/2&&v<d/2&&Math.abs(feet.y-floor)<.16?active.place:null;
    return inside?'inside':gap>.06?'approach':undefined;
  }
  function sample(x,z,h,area){
    if(!active||active.island.id!==area||Math.abs(h-active.floor)>.22)return street.sample(x,z,h,area);
    const r=active,u=x-r.x,v=z-r.z;
    const aisle=Math.abs(u-r.dx)<r.half-margin;
    if(v>r.d/2-.22){
      if(aisle&&v<r.front+(r.place.id==='office' ? .46 : .31))return {area,y:r.floor};
      if(Math.abs(u)<r.w/2+.13&&v<r.d/2+.10)return null;
      return street.sample(x,z,h,area);
    }
    if(Math.abs(u)>r.w/2+.11||v< -r.d/2-.11)return street.sample(x,z,h,area);
    if(Math.abs(u)>r.w/2-.23||v< -r.d/2+.23||blocked(model.solids,u,v))return null;
    return {area,y:r.floor};
  }
  // Seats are registered by the same builders as the cushions. Look only
  // in the current room and reject occupied seats and approaches across
  // tables or partitions. Nothing is added to the per-step collision loop.
  function seat(feet,residents,staff,hall){
    const campus=!inside&&hall?.visible;
    const shell=inside?model.interior:campus?hall.children.find(c=>c.userData.visitorSeats):null;
    if(!shell || Math.abs(feet.y-shell.userData.floorHeight)>.18)return;
    const area=campus?'soochow':active.island.id;
    const baseX=shell.position.x+(campus?hall.position.x:0);
    const baseZ=shell.position.z+(campus?hall.position.z:0);
    let best,distance=.98;
    for(const mark of shell.userData.visitorSeats){
      const x=baseX+mark.x,z=baseZ+mark.z;
      const dx=feet.x-x,dz=feet.z-z;
      const gap=Math.hypot(dx,dz);
      if(gap>=distance)continue;
      const occupied=target=>{
        const p=target.feet;
        return !target.hidden && p && Math.abs(p.y-feet.y)<.45 &&
          (p.x-x)**2+(p.z-z)**2<.49**2;
      };
      if(residents?.some(occupied)||staff?.some(occupied))continue;
      let blocked=false;
      for(let d=gap;d>.52;d-=.05){
        if(!sample(x+dx*d/gap,z+dz*d/gap,feet.y,area)){blocked=true;break;}
      }
      if(blocked)continue;
      best={x,z,height:mark.height,heading:mark.facing>0?Math.PI:0};
      distance=gap;
    }
    return best;
  }
  // The new room may appear after the static camera index was built.
  // Clip the shoulder boom locally against the real walls and ceiling.
  function clip(anchor,dir,reach){
    if(!active)return reach;
    const r=active,x=anchor.x-r.x,z=anchor.z-r.z;
    if(z>r.d/2+.5||Math.abs(x)>r.w/2||z< -r.d/2)return reach;
    for(let t=.05;t<=reach;t+=.06){
      const u=x+dir.x*t,v=z+dir.z*t;
      if(v>r.d/2+.17)break;
      if(Math.abs(u)>r.w/2-.145||v< -r.d/2+.15||anchor.y+dir.y*t>r.floor+headroom-.16||
        (v>r.d/2-.14&&Math.abs(u-r.dx)>r.half-.13))return t-.05;
    }
    return reach;
  }
  return {ground:{...street,sample},update,clip,seat,dispose:clear,get inside(){return inside;},
    get place(){return active?.place;},get shell(){return model?.interior;},
    tight:feet=>active?1-MathUtils.smoothstep(feet.z-active.z,active.d/2-1,active.front+.6):0};
}
