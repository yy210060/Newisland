import * as THREE from 'three';
import { footPath, pathDistance, walkPosition } from './routes.js';
import { bridgeHeads, parkingBay, deckPoint, westExit } from './scooter-bridge.js';
import { placesById } from './places.js';

const homes='housing-services-island', mall='mall-island';
const journeys=new Map();
function access(place,home,slot,transfer=false){
  // Follow the aisle to the gate before turning toward the pedestrian ring.
  const path=footPath(place,transfer?westExit.id:home?homes+':14':mall+':0');
  if(!path.length)return [];
  const end=parkingBay(home,slot).point;
  const aisle=end.clone();
  aisle.z=bridgeHeads[home?1:0].z;
  if(transfer)return [...path,aisle,end];
  if(place==='tower')return [path[0],new THREE.Vector3(path[0].x,1.69,-9),aisle,end];
  const gate=home?new THREE.Vector3(77.14,1.69,37):new THREE.Vector3(86.55,1.69,-9);
  return [...path,gate,aisle,end];
}
export function ridePlan(from,to,seconds,slot=0,transfer=false,wet=false) {
  const a=placesById.get(from)?.island,b=transfer?homes:placesById.get(to)?.island;
  if(!((a===homes&&b===mall)||(a===mall&&b===homes)))return null;
  const key=[from,to,seconds,slot,transfer,wet].join('/');
  if(journeys.has(key))return journeys.get(key);
  const lead=access(from,a===homes,slot),exit=access(to,b===homes,slot,transfer).reverse();
  if(!lead.length||!exit.length)return null;
  const direction=a===homes?-1:1;
  const riding=[];
  const lane=-direction*.46;
  for(let i=0;i<=(36+8)*8;i++){
    const z=direction===1?-8+i/8:36-i/8;
    const turn=THREE.MathUtils.smoothstep(Math.min(z+8,36-z),0,1.4);
    riding.push(deckPoint(z,lane*turn+(z<0?.58:-.58)*(1-turn)));
  }
  // Round the turns between the bay aisle and the through lane.
  function turn(bay,entry,sign){
    const centre=bay.clone();
    centre.z=bay.z<0?-9:37;
    const tangent=entry.clone();
    tangent.z=centre.z;
    const approach=centre.clone();
    approach.x=entry.x+Math.sign(centre.x-entry.x)*.87;
    const path=[bay,centre,...new THREE.QuadraticBezierCurve3(approach,tangent,entry).getPoints(16)];
    return sign===1?path.slice(0,-1):path.slice(0,-1).reverse();
  }
  riding.unshift(...turn(lead.at(-1),riding[0],1));
  riding.push(...turn(exit[0],riding.at(-1),-1));
  const length=pathDistance(riding),before=pathDistance(lead),after=pathDistance(exit);
  const walkLimit=2.4, rideLimit=wet?3.5:4;
  const minimum=(before+after)/walkLimit+length/rideLimit;
  // The final walk can form part of the outing. Reserve two seconds for
  // yielding and never compress a journey to make up a missed connection.
  const scheduled=seconds;
  if(transfer)seconds=Math.max(seconds,minimum+2);
  if(seconds<minimum+(wet?.7:0) || seconds-scheduled>30)return null;
  const walkSpeed=Math.min(walkLimit,(before+after+length*walkLimit/rideLimit)/Math.max(minimum,seconds-2));
  const board=before/walkSpeed,park=seconds-after/walkSpeed;
  if(park>scheduled)return null;
  const recovery=Math.max(0,Math.min(.24,rideLimit*(park-board)/length-1));
  const plan={lead,exit,riding,length,seconds,board,park,recovery};
  journeys.set(key,plan);
  return plan;
}

export function ridePosition(plan,t,point,ahead) {
  if(t<plan.board) {
    walkPosition(plan.lead,t/plan.board,point);
    return false;
  }
  if(t>=plan.park) {
    walkPosition(plan.exit,(t-plan.park)/(plan.seconds-plan.park),point);
    return false;
  }
  const f=(t-plan.board)/(plan.park-plan.board);
  walkPosition(plan.riding,f,point);
  walkPosition(plan.riding,f+.12/plan.length,ahead);
  return true;
}

const before=new THREE.Vector3(),after=new THREE.Vector3(),aim=new THREE.Vector3();

// Aim down the local tangent, rather than rotating through 90° in one
// frame at a bay. Banking follows signed curvature and real ground speed.
export function steerBike(bike,trip,seconds,dt,travel,reduced) {
  const plan=trip.plan;
  const distance=(trip.lastTime-trip.delay-plan.board)*plan.length/(plan.park-plan.board);
  walkPosition(plan.riding,(distance-.39)/plan.length,before);
  walkPosition(plan.riding,(distance+.39)/plan.length,after);
  const point=bike.position;
  bike.lookAt(aim.subVectors(after,before).add(point));
  const dx=point.x-before.x,dz=point.z-before.z;
  const u=after.x-point.x,v=after.z-point.z;
  const bend=Math.atan2(dz*u-dx*v,dx*u+dz*v);
  const speed=dt>0 && dt<.35 ? Math.min(4,travel/dt) : 0;
  const target=Math.max(-.165,Math.min(.165,bend*speed*speed*.043));
  trip.lean=reduced||!speed?0:(trip.lean??0)+(target-(trip.lean??0))*(1-Math.exp(-dt*10));
  bike.rotateZ(-trip.lean);
  // Signed curvature of the arc through the sampled tyre tracks.
  const chord=Math.hypot(after.x-before.x,after.z-before.z);
  bike.userData.steer(!reduced && speed && chord>.01 ? 2*Math.sin(bend)/chord : 0);
  // Both aisles turn left onto the span, right off it. Keep indicators
  // off across the rolling curves, which have no junctions.
  const side=distance<.7 || distance>plan.length-.7 || point.z>=-6 && point.z<=34 ? 0 :
    (point.z-14)*(plan.riding.at(-1).z-plan.riding[0].z)<0 ? 1 : -1;
  if(trip.side!==side) {
    trip.side=side;
    trip.startSignal=seconds;
  }
  const braking=(dt>0 && dt<.35 && speed<.025) || plan.length-distance<.84;
  bike.userData.signal(reduced || (seconds-trip.startSignal)%.82<.49 ? side:0, braking);
}
