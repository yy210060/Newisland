// Walking riders use the same vehicle transform and window height as
// sightseeing passengers. Only this mode needs the actual sliding leaves.
import {BoxGeometry,Color,DynamicDrawUsage,Float32BufferAttribute,InstancedMesh,MathUtils,Matrix4,Mesh,MeshLambertMaterial,Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {passengerCabin,cars} from './passenger-cabin.js';
import {passengerView} from './ride-camera.js';
import {stationAccess} from './rail-geometry.js';
import {stations} from './rail-data.js';
import {boardingDoor} from './passengers.js';
import {deckY,halfWidth,roadY} from './west-bay.js';

const portals={
  bus:[{side:1,z:0,half:.44},{side:-1,z:0,half:.44}],
  train:[{side:-1,z:-.68,half:.23},{side:-1,z:.68,half:.23}]
};
// Match the gate nearest each platform. The platforms curve in opposite
// directions along the line; the leading coach is always facing local +Z.
const trainEntries=stations.map(station=>{
  const {position,platform,forward}=stationAccess(station);
  const delta=platform.sub(position),offset=delta.dot(forward);
  const edge=delta.z*forward.x-delta.x*forward.z-1.05;
  return {index:offset-boardingDoor(offset)<0?0:1,edge,rise:delta.y-cars.train.floor};
});
const busEntries=[0,1].map(index=>({index,edge:halfWidth,rise:deckY-roadY-cars.bus.floor}));
const entryAt=(kind,stop)=>kind==='train'?trainEntries[stop]:busEntries[stop===0?0:1];
export const seatKeys=['1A','1B','2A','2B','aisle'];
export const exitDuration=.88;

function cabinShell(mode){
  const doors=portals[mode],shell=passengerCabin(mode,doors);
  const {floor,sill,x,roof,wall,frame,edge}=cars[mode],w=doors[0].half;
  const parts=[];
  function panel(y,z,h,d,tint){
    const geometry=new BoxGeometry(.014,h,d).translate(0,y,z);
    const paint=new Color(tint),rgb=[];
    for(let i=0;i<geometry.attributes.position.count;i++)rgb.push(paint.r,paint.g,paint.b);
    geometry.setAttribute('color',new Float32BufferAttribute(rgb,3));
    parts.push(geometry);
  }
  panel((floor+sill)/2,0,sill-floor,w,wall);
  panel(sill-.021,0,.028,w,edge);
  panel(sill+.002,0,.018,w,frame);
  for(const side of [-1,1])panel((floor+roof)/2,side*(w-.014)/2,roof-floor,.014,frame);
  const leaves=new InstancedMesh(mergeGeometries(parts),new MeshLambertMaterial({
    vertexColors:true,emissive:'#241c17',fog:false
  }),doors.length*2);
  leaves.name='walk-cabin-doors';
  leaves.instanceMatrix.setUsage(DynamicDrawUsage);
  leaves.frustumCulled=false;
  const plate=new Mesh(new BoxGeometry(1,.018,w*2-.04),new MeshLambertMaterial({color:'#b1bcaf'}));
  plate.name='walk-boarding-plate';
  shell.add(leaves,plate);
  let lastEntry,lastGap;
  const matrix=new Matrix4();
  shell.userData.slide=(entry,gap)=>{
    if(lastEntry===entry && lastGap===gap)return;
    lastEntry=entry;lastGap=gap;
    const {index,edge,rise}=entry;
    // Match the actual platform edge, including the varying rail gap on
    // bends. The short plate retracts with the doors, never while crossing.
    plate.visible=gap>0;
    if(plate.visible){
      const {side,z}=doors[index],reach=edge-x;
      plate.scale.x=Math.hypot(reach,rise)*gap;
      plate.rotation.z=side*Math.atan2(rise,reach);
      plate.position.set(side*(x+.5*reach*gap),floor-.009+.5*rise*gap,z);
    }
    doors.forEach(({side,z},i)=>{
      const open=index===i?gap:0;
      const center=side*(x+.019+.019*MathUtils.smoothstep(open,0,.22));
      const half=w/2+(w+.008)*MathUtils.smoothstep(open,.18,1);
      leaves.setMatrixAt(i*2,matrix.makeTranslation(center,0,z-half));
      leaves.setMatrixAt(i*2+1,matrix.makeTranslation(center,0,z+half));
    });
    leaves.instanceMatrix.needsUpdate=true;
  };
  shell.userData.slide(entryAt(mode,0),0);
  return shell;
}

// Each pair is centred above a real cushion. The train has inward-facing
// benches, while bus seats look out of their nearest transverse window.
export function seatPosition(mode,key){
  const {x,z,eye}=cars[mode],bus=mode==='bus';
  if(key==='aisle')return {x:0,y:eye,z:bus?.35:.12,angle:0};
  const side=key.endsWith('A')?1:-1,row=key.startsWith('1')?1:-1;
  return {
    x:side*x*(bus?.61:.76),y:eye-(bus?.055:.035),z:row*z*(bus?.674:1.84/12),
    angle:(bus?side:-side)>0?0:180
  };
}

const ease=(n,a,b)=>MathUtils.smoothstep(n,a,b);
const blend=MathUtils.lerp;

// Position unfolds from the open sill to the centre aisle, then across
// to the seat. The journey clock also handles skipped waits and paused play.
export function walkCabin(trip){
  const {kind,from,seconds,depart}=trip.state;
  const {x,eye}=cars[kind],doors=portals[kind],bus=kind==='bus';
  const opening=bus?.8:.3,entry=entryAt(kind,from);
  const enterDuration=Math.min(.94,Math.max(0,depart-seconds-opening));
  const offset=new Vector3();
  let key=bus && doors[entry.index].side<0?'1A':'1B';
  let seat=seatPosition(kind,key),previous=null,changedAt=seconds;
  const eyePose={...seat};
  function select(next){
    if(!seatKeys.includes(next) || key===next)return;
    key=next;
    changedAt=trip.state.seconds;
    // During the threshold crossing the route is still common to all seats.
    // Later switches start at the rendered pose, even if tapped in succession.
    previous=changedAt<seconds+enterDuration?null:{...eyePose};
    seat=seatPosition(kind,key);
  }
  function aim(anchor,view,focus,aspect,yaw,pitch,frame){
    const state=trip.state,now=state.seconds;
    const left=state.arrive-now;
    const exit=entryAt(kind,state.to);
    const alighting=state.to===state.destination && left<1.35;
    const door=doors[(alighting?exit:entry).index];
    if(left<=opening)frame.userData.slide(exit,ease(opening-left,bus?.08:.04,opening));
    else frame.userData.slide(entryAt(kind,state.from),ease(state.depart-now,bus?.08:.04,opening));

    let {x:px,y:py,z:pz,angle}=seat;
    const elapsed=now-seconds;
    if(alighting){
      const crossing=ease(trip.exitTime,0,exitDuration);
      px=blend(seat.x,0,ease(1.35-left,0,.45))+door.side*(exit.edge+.21)*crossing;
      py=blend(seat.y,eye,ease(1.35-left,0,.4))+exit.rise*ease(Math.abs(px),x,exit.edge);
      pz=blend(seat.z,door.z,ease(1.35-left,.4,1.32));
      angle=blend(seat.angle,door.side>0?0:180,ease(1.35-left,.05,1.32));
    }else if(!previous && enterDuration>.25 && elapsed<enterDuration+.84){
      const age=elapsed-enterDuration;
      px=door.side*(entry.edge+.21)*(1-ease(elapsed,0,enterDuration))+seat.x*ease(age,.44,.84);
      py=blend(eye,seat.y,ease(age,.44,.84))+entry.rise*ease(Math.abs(px),x,entry.edge);
      pz=blend(door.z,seat.z,ease(age,0,.46));
      angle=blend(door.side<0?0:180,seat.angle,ease(age,0,.84));
    }else if(previous && now-changedAt<1){
      const age=now-changedAt;
      px=previous.x*(1-ease(age,0,.28))+seat.x*ease(age,.72,1);
      py=blend(previous.y,eye,ease(age,0,.28))+(seat.y-eye)*ease(age,.72,1);
      pz=blend(previous.z,seat.z,ease(age,.28,.72));
      angle=blend(previous.angle,seat.angle,ease(age,0,1));
    }
    eyePose.x=px;eyePose.y=py;eyePose.z=pz;eyePose.angle=angle;
    passengerView(kind,anchor,view,focus,aspect,yaw+angle,pitch);
    offset.set(px,py,pz).applyMatrix4(anchor.matrixWorld).sub(view.position);
    focus.add(offset);
    view.position.add(offset);
  }
  return {get key(){return key;},build:()=>cabinShell(kind),select,aim};
}
