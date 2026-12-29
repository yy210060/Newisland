import * as THREE from 'three';
import { footPath, pathDistance, walkPosition } from './routes.js';
import { bridgeHeads, parkingBay, deckPoint, westExit } from './scooter-bridge.js';
import { placesById } from './places.js';

const homes='housing-services-island', mall='mall-island';
const journeys=new Map();
const north=bridgeHeads[0].z,south=bridgeHeads[1].z;
const walkLimit=2.4;

// A through trip to the north can exceed the time left after parking.
// Take a shared e-bike across the long span and on the central streets,
// dismount for both lifts and leave the final approach on foot. In rain
// decline the connection instead of increasing the permitted speed.
function cycleConnection(path,secondsNeeded) {
  const first=path.findIndex((p,i)=>i && p.y-path[i-1].y>2);
  if(first<0)return;
  // Guandu Bridge now includes the station junction on its level deck.
  // Locate the descent itself, independent of how many deck nodes precede it.
  const down=path.findIndex((p,i)=>i>first+1 && path[i-1].y-p.y>2);
  if(down<0 || down+2>=path.length)return;
  const along=i=>pathDistance(path.slice(0,i+1));
  const last=pathDistance(path)-walkLimit*32;
  let end=down+2;
  while(end+1<path.length && along(end+1)<last)end++;
  const ranges=[[along(first)+1.65,along(down-1)-1.65],[along(down+1)+1,along(end)]];
  const distance=ranges.reduce((sum,[a,b])=>sum+b-a,0);
  const ease=.65, cruise=distance/walkLimit-secondsNeeded-2*ease;
  if(cruise<=0)return;
  const speed=walkLimit*(1+secondsNeeded/cruise);
  if(speed>3.45)return;
  let saved=0;
  const stages=[];
  for(const [a,b] of ranges){
    const start=a/walkLimit-saved;
    const duration=(b-a+(speed-walkLimit)*ease)/speed;
    if(duration<2*ease)return;
    saved+=(b-a)/walkLimit-duration;
    stages.push({start,end:start+duration,a,b,speed,ease});
  }
  return stages;
}

export function onSharedBike(plan,time){
  return plan?.cycle?.some(s=>time-plan.park>=s.start && time-plan.park<s.end)??false;
}

function exitProgress(plan,time){
  if(!plan.cycle)return time/(plan.seconds-plan.park);
  // Integrate a linear speed ramp at each end of both riding sections.
  let distance=time*walkLimit;
  for(const {start,end,speed,ease} of plan.cycle){
    const t=THREE.MathUtils.clamp(time-start,0,end-start);
    const ramp=Math.min(t,end-start-t,ease);
    distance+=(speed-walkLimit)*(t<ease ? .5*ramp*ramp/ease :
      t>end-start-ease ? end-start-ease-.5*ramp*ramp/ease : t-ease*.5);
  }
  return distance/pathDistance(plan.exit);
}
function access(place,home,slot,transfer=false){
  // Follow the aisle to the gate before turning toward the pedestrian ring.
  const path=footPath(place,transfer?westExit.id:home?homes+':14':mall+':0');
  if(!path.length)return [];
  const end=parkingBay(home,slot).point;
  const aisle=end.clone();
  aisle.z=bridgeHeads[home?1:0].z;
  if(transfer)return [...path,aisle,end];
  if(place==='tower')return [path[0],new THREE.Vector3(path[0].x,1.69,north),aisle,end];
  const {island,walk,z}=bridgeHeads[home?1:0];
  const gate=new THREE.Vector3(island.x+walk,1.69,z);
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
  const steps=Math.ceil((south-north-2)*8);
  for(let i=0;i<=steps;i++){
    const z=THREE.MathUtils.lerp(north+1,south-1,direction===1?i/steps:1-i/steps);
    const turn=THREE.MathUtils.smoothstep(Math.min(z-north-1,south-1-z),0,1.4);
    riding.push(deckPoint(z,lane*turn+(z<0?.58:-.58)*(1-turn)));
  }
  // Round the turns between the bay aisle and the through lane.
  function turn(bay,entry,sign){
    const centre=bay.clone();
    centre.z=bay.z<0?north:south;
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
  const rideLimit=wet?3.5:4;
  const minimum=(before+after)/walkLimit+length/rideLimit;
  // The final walk can form part of the outing. Reserve two seconds for
  // yielding and never compress a journey to make up a missed connection.
  const scheduled=seconds;
  // Allow enough time at the fire station to ride the lift in both
  // directions and return to the door before the home commute starts.
  const allowance=to==='fire'?27:30;
  const shortfall=minimum+2-scheduled-allowance;
  const cycle=transfer && !wet && shortfall>0 ? cycleConnection(exit,shortfall) : null;
  if(transfer)seconds=cycle?scheduled+allowance:Math.max(seconds,minimum+2);
  if(!cycle && (seconds<minimum+(wet?.7:0) || seconds-scheduled>allowance))return null;
  const walkSpeed=Math.min(walkLimit,(before+after+length*walkLimit/rideLimit)/Math.max(minimum,seconds-2));
  const board=before/walkSpeed,park=cycle?board+length/rideLimit+2:seconds-after/walkSpeed;
  if(park>scheduled)return null;
  const recovery=Math.max(0,Math.min(.24,rideLimit*(park-board)/length-1));
  const plan={lead,exit,riding,length,seconds,board,park,recovery,cycle};
  journeys.set(key,plan);
  return plan;
}

export function ridePosition(plan,t,point,ahead) {
  if(t<plan.board) {
    walkPosition(plan.lead,t/plan.board,point);
    return false;
  }
  if(t>=plan.park) {
    walkPosition(plan.exit,exitProgress(plan,t-plan.park),point);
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
  const side=distance<.7 || distance>plan.length-.7 || point.z>=north+3 && point.z<=south-3 ? 0 :
    (point.z-(south+north)/2)*(plan.riding.at(-1).z-plan.riding[0].z)<0 ? 1 : -1;
  if(trip.side!==side) {
    trip.side=side;
    trip.startSignal=seconds;
  }
  const braking=trip.braking || (dt>0 && dt<.35 && speed<.025) || plan.length-distance<.84;
  bike.userData.signal(reduced || (seconds-trip.startSignal)%.82<.49 ? side:0, braking);
}
