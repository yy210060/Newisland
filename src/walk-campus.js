import {CanvasTexture,DoubleSide,Group,MathUtils,Mesh,MeshBasicMaterial,PlaneGeometry,SRGBColorSpace} from 'three';
import {groundById} from './islands.js';
import {placesById,buildingAccess} from './places.js';
import {buildingKit,campusStoreys,makeInterior} from './models.js';
import {setNightLights} from './night-lighting.js';
import {english} from './language.js';
import {campusLesson} from './walk-lesson.js';
import {interiorShell} from './interior-art.js';

const campus=placesById.get('campus'), land=groundById.get(campus.island);
const {local:[cx,cz],size}=interiorShell(campus);
const [,floor,doorZ]=buildingAccess(campus).door;
const x0=land.x+cx,z0=land.z+cz,front=doorZ-cz;
const halfDoor=1.07, radius=.245;
const cream='#f2dfba',oak='#845339',dark='#533a32',brass='#dbaa5a',green='#225356';

// Artwork is only rasterised on opening the walking controls. Its texel
// density is independent of the overview and of the user's UI font size.
function inscription(parent,x,y,z,width,height,first,second){
  if(typeof document==='undefined')return;
  const c=document.createElement('canvas');
  c.width=1024;c.height=Math.round(c.width*height/width);
  const ctx=c.getContext('2d');
  ctx.fillStyle='#154447';ctx.fillRect(0,0,c.width,c.height);
  ctx.strokeStyle='#eac989';ctx.lineWidth=3;ctx.strokeRect(10,10,c.width-20,c.height-20);
  ctx.textAlign='center';ctx.textBaseline='middle';
  ctx.font='bold '+Math.round(c.height*.35)+'px "Noto Serif TC",serif';
  ctx.fillStyle='#fff1cc';ctx.fillText(first,512,c.height*.40,935);
  ctx.font='bold '+Math.round(c.height*.14)+'px system-ui,sans-serif';
  ctx.fillStyle='#efcd86';ctx.fillText(second,512,c.height*.74,954);
  const map=new CanvasTexture(c);
  map.colorSpace=SRGBColorSpace;
  map.anisotropy=4;
  const label=new Mesh(new PlaneGeometry(width,height),new MeshBasicMaterial({map,toneMapped:false}));
  label.position.set(x,y,z);label.userData.walkSign=true;parent.add(label);
}

// The shell is built in floor coordinates. Wooden rails and glass lights
// frame real openings, so the view through the doorway is the live street.
function hallFinish(){
  const kit=buildingKit(true);
  const group=new Group();
  const part=(x,y,z,w,h,d,c,mat='timber')=>kit.part('box',x,y,z,w,h,d,c,0,0,mat);
  const light=(x,y,z,w,h,d)=>kit.lamp(x,y,z,w,h,d,'#ffedbd');
  part(0,2.32,0,12.14,.16,6.13,'#f4e5c5','concrete');
  for(let i=-3;i<=3;i++){
    part(i*1.71,2.195,0,.105,.11,6.02,oak);
    part(i*1.71,2.141,0,.036,.01,6.01,brass,'metal');
  }
  for(const z of [-1.50,.94]){
    part(0,2.18,z,11.95,.17,.15,dark);
    for(const x of [-4.24,-1.28,1.28,4.24]){
      part(x,2.071,z,1.05,.075,.205,green,'metal');
      part(x,2.023,z,.98,.03,.173,'#fff3c8');
      light(x,2.005,z,.98,.012,.175);
    }
  }
  // A framed slate and a pair of noticeboards on the back wall.
  part(0,1.13,-2.97,11.88,2.26,.16,'#b97758','brick');
  part(0,1.2,-2.868,11.61,2.12,.056,'#e5cfab','concrete');
  part(0,.31,-2.82,11.72,.62,.065,green);
  part(0,.65,-2.81,11.74,.061,.09,oak);
  part(0,1.40,-2.767,3.95,1.22,.08,oak);
  part(0,1.40,-2.714,3.79,1.08,.034,'#234942');
  part(0,.84,-2.678,3.89,.043,.155,brass,'metal');
  for(let i=0;i<4;i++)part(.88+i*.128,.874,-2.66,.108,.023,.028,i%2?cream:'#e7ab78');
  for(const s of [-1,1]){
    part(s*3.55,1.65,-2.813,2.4,.66,.06,oak);
    part(s*3.55,1.65,-2.768,2.31,.58,.05,green);
    for(let i=0;i<5;i++){
      const x=s*3.55+(i-2)*.432;
      part(x,1.64,-2.73,.353,.427,.025,i%2?cream:'#aecfd1');
      part(x,1.824,-2.71,.115,.054,.018,brass,'metal');
      for(let j=0;j<4;j++)part(x-.035*(j%2),1.704-.058*j,-2.712,j%2?.18:.247,.018,.012,green);
    }
    // Daylight comes in through the side windows above a panelled dado.
    for(const [y,h] of [[.40,.8],[2.095,.31]])part(s*5.9,y,0,.18,h,5.96,'#aa6852','brick');
    part(s*5.77,.382,0,.095,.764,5.83,green);
    for(const y of [.084,.72,.82,1.61,1.925]){
      part(s*5.803,y,0,y===.82?.32:.208,y===.82?.07:.042,5.87,y===.82?oak:cream);
    }
    for(let i=-4;i<=4;i++){
      part(s*5.85,1.37,i*.70,.175,1.17,.068,cream);
      part(s*5.704,.397,i*.70,.049,.592,.045,oak);
    }
    for(const end of [-1,1])part(s*5.866,1.31,end*2.86,.235,2,.27,oak);
    // The two outer walls are split at the opening, all the way to the floor.
    part(s*3.617,1.125,2.94,4.73,2.25,.16,'#ae7056','brick');
    part(s*3.581,1.13,2.837,4.69,2.26,.047,'#efd6ab','concrete');
    part(s*3.581,.273,2.791,4.69,.546,.05,green);
    part(s*3.58,.572,2.78,4.69,.054,.067,oak);
    for(let i=0;i<4;i++){
      const x=s*(1.89+i*1.117);
      part(x,1.152,3.055,.86,1.394,.145,cream);
      part(x,1.152,3.137,.742,1.263,.035,'#62868a','glass');
      part(x,1.152,3.171,.046,1.273,.045,cream);
      part(x,1.409,3.171,.75,.05,.045,cream);
      part(x,.448,3.126,.995,.083,.203,cream,'stone');
      part(x,1.89,3.094,.99,.102,.21,cream,'stone');
    }
    part(s*1.262,1.051,3.096,.223,2.102,.52,green);
    part(s*1.143,1.024,front,.053,2.048,.125,brass,'metal');
    part(s*1.364,.137,3.223,.384,.274,.322,cream,'stone');
    part(s*1.49,1.1,3.167,.167,1.989,.204,cream,'stone');
    part(s*1.49,1.905,3.17,.295,.12,.328,brass,'metal');
  }
  part(0,2.126,3.007,3.44,.296,.425,green);
  part(0,2.029,3.52,3.84,.131,1.18,green,'metal');
  part(0,2.095,3.52,3.94,.048,1.22,brass,'metal');
  part(0,1.961,4.081,3.81,.035,.045,brass,'metal');
  part(0,1.817,3.204,2.359,.343,.117,green);
  inscription(group,0,1.816,3.27,2.26,.31,'東 吳 人 權 學 程','H U M A N   R I G H T S    /    S O O C H O W');
  for(const s of [-1,1])light(s*1.05,1.952,3.724,.89,.027,.06);
  part(0,.004,3.149,2.29,.008,.562,'#d9bb92','stone');
  for(const z of [3.046,3.27,3.34])part(0,.011,z,2.20,.01,.026,brass,'metal');
  // Thin inset joints, below rugs and furniture.
  for(let i=-9;i<=9;i++)part(0,.001,i*.31,11.62,.002,.006,'#815942');
  group.add(kit.build());
  return group;
}

function doorLeaf(side){
  const k=buildingKit(false),w=halfDoor;
  const beam=(x,y,w,h,c)=>k.part('box',x,y,0,w,h,.048,c,0,0,'metal');
  for(const s of [-1,1]){
    beam(s*(w/2-.022),.832,.044,1.64,green);
    beam(0,.832+s*.79,w,.068,green);
    beam(0,.798+s*.043,w,.014,brass);
  }
  beam(-side*(w/2-.118),.85,.033,.327,brass);
  const leaf=k.build();
  // The pane moves with the frame. Keep the moving frame out of the
  // static chase-camera index; its open recesses have their own jambs.
  leaf.userData.walkLeaf=true;
  if(typeof document!=='undefined'){
    const pane=new Mesh(new PlaneGeometry(w,1.614),new MeshBasicMaterial({
      color:'#92d2d2',transparent:true,opacity:.19,depthWrite:false,side:DoubleSide
    }));
    pane.userData.walkPane=true;
    leaf.add(pane);
  }
  leaf.position.set(side*w/2,0,front);
  return leaf;
}

// Only the central opening overrides the lot exclusion. All other outside
// approaches still use the ordinary wall, terrace, rail and street tests.
export function campusFloor(street,fixtures){
  const furniture=fixtures.filter(([, ,w,d,bottom])=>bottom<.70 && w>.025 && d>.025);
  return {...street,sample(x,z,h,area){
    const u=x-x0,v=z-z0;
    if(!Number.isFinite(u+v+h))return street.sample(x,z,h,area);
    if(area!==land.id || Math.abs(h-floor)>.18 || Math.abs(u)>6.15 || v< -3.1 || v>front+.29)
      return street.sample(x,z,h,area);
    if(v>2.52 && Math.abs(u)>halfDoor-radius){
      if(v>3.10)return street.sample(x,z,h,area);
      return null;
    }
    if(Math.abs(u)>5.66-radius || v< -2.80+radius)return null;
    for(const [fx,fz,w,d] of furniture){
      const dx=Math.max(0,Math.abs(u-fx)-w*.5),dz=Math.max(0,Math.abs(v-fz)-d*.5);
      if(dx*dx+dz*dz<radius*radius)return null;
    }
    return {area:land.id,y:floor};
  }};
}

export function createCampusHall(landmarks,street,en=english){
  const district=landmarks?.children.find(o=>o.userData.area===land.id);
  const exterior=district?.children.find(o=>o.isGroup&&o.userData.exterior===campus.id);
  if(!exterior)return {ground:street,update(){},interaction(){return null;},dispose(){}};
  const hall=new Group(), fixtures=[];
  hall.name='campus-walk-in';
  hall.position.set(land.x,0,land.z);
  const room=makeInterior(campus,{x:0,z:0},0,[],null,fixtures);
  for(const {group} of room.userData.cutWalls)group.visible=false;
  const shell=hallFinish();
  const lesson=campusLesson(shell,size,en);
  shell.position.set(cx,floor,cz);
  const leaves=[doorLeaf(-1),doorLeaf(1)];
  shell.add(...leaves);
  const top=campusStoreys();
  for(const part of exterior.children){
    if(part.isMesh && !part.isInstancedMesh)top.add(part.clone());
  }
  hall.add(room,shell,top);
  hall.visible=false;
  landmarks.add(hall);
  const ground=campusFloor(street,fixtures);
  let active=false;
  function indoors(feet){
    // The lens and shoulder should both clear the projecting canopy as the
    // visitor crosses the threshold in either direction.
    if(!active || Math.abs(feet.x-x0)>5.8 || feet.z-z0< -3.05 || feet.y<floor-.08)return 0;
    return 1-MathUtils.smoothstep(feet.z-z0,front-1.52,front+.63);
  }
  function update(feet,night){
    const u=feet?.x-x0,v=feet?.z-z0;
    const show=!!feet && Math.abs(u)<17 && Math.abs(v)<17;
    if(active!==show){
      active=hall.visible=show;
      exterior.visible=!show;
      if(show)setNightLights(hall,!!night);
    }
    if(!show)return;
    // Movement drives the leaves, so they never stop half-closed when
    // motion is reduced. Keep the approach clear of the chase camera.
    const amount=1-MathUtils.smoothstep(Math.hypot(u,(v-front)*(v<front ? .52 : 1)),1.26,2.15);
    leaves[0].position.x=-halfDoor*(.5+amount);
    leaves[1].position.x=halfDoor*(.5+amount);
    if(v<front && v>=-3.05 && Math.abs(u)<5.8 && Math.abs(feet.y-floor)<.08)return 'inside';
    if(v>=front && v<front+1.86 && Math.abs(u)<1.2)return 'approach';
  }
  function interaction(feet){
    if(!active||!feet||Math.abs(feet.y-floor)>.08)return null;
    return lesson.near(feet.x-x0,feet.z-z0);
  }
  function dispose(){
    lesson.dispose();
    if(active)exterior.visible=true;
    hall.removeFromParent();
    room.getObjectByName('room-shade')?.removeFromParent();
    hall.traverse(node=>{
      if(node.isInstancedMesh)node.dispose();
      if(node.userData.walkSign||node.userData.walkPane){
        node.material.map?.dispose();
        node.geometry.dispose();
        node.material.dispose();
      }
    });
  }
  return {ground,update,dispose,hall,indoors,interaction};
}
