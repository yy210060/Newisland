import {MathUtils,Vector3} from 'three';
import {westService} from './west-bay-service.js';
import {legs,stops} from './west-bay.js';

const paths=legs.map(points=>{
  let length=0;
  const distances=points.map((v,i)=>i?length+=v.distanceTo(points[i-1]):0);
  return {points,distances,length};
});
function locate({points,distances,length},d,out){
  d=MathUtils.clamp(d,0,length);
  let lo=0,hi=points.length-1;
  while(hi>lo+1){
    const m=(hi+lo)>>1;
    if(distances[m]<d)lo=m;else hi=m;
  }
  return out.lerpVectors(points[lo],points[hi],(d-distances[lo])/(distances[hi]-distances[lo]));
}
const at=new Vector3(),front=new Vector3(),rear=new Vector3();
export function westPosition(seconds){
  const state=westService(seconds);
  const {stop,leg,atStop,t,arrive,leave,toWheel,end}=state;
  const direction=leg===0?1:-1;
  let forward=toWheel===(direction===1);
  const side=stop===0?1:-1;
  if(atStop){
    const elapsed=t-arrive;
    if(stop!==2 && elapsed<(leave-arrive)/2) forward=!forward;
    const door=MathUtils.smoothstep(Math.min(elapsed,leave-t),.08,.8);
    return {...state,x:stops[stop].x,z:stops[stop].z,yaw:[0,Math.PI/2,Math.PI,Math.PI][stop],
      velocity:0,roll:0,forward,door,side};
  }
  // Four seconds of acceleration and braking. The area under the speed
  // curve equals the route length, even in the reverse direction.
  const path=paths[leg],duration=end-leave,ramp=4;
  const speed=path.length/(duration-ramp);
  const time=toWheel?t-leave:end-t;
  const edge=Math.min(time,duration-time);
  const u=Math.min(1,edge/ramp);
  const d=edge<ramp?speed*ramp*u**3*(1-u/2):speed*(edge-ramp/2);
  const s=time<=duration/2?d:path.length-d;
  locate(path,s,at);
  locate(path,s+.66,front);
  locate(path,s-.66,rear);
  const yaw=Math.atan2((front.x-rear.x)*direction,(front.z-rear.z)*direction);
  // Lateral acceleration rolls the sprung body slightly away from
  // the turn. Keep the platform sill level whenever the bus is docked.
  const velocity=speed*u*u*(3-2*u)*(forward?1:-1);
  const frontAngle=Math.atan2(front.x-at.x,front.z-at.z);
  const backAngle=Math.atan2(at.x-rear.x,at.z-rear.z);
  const curvature=Math.sin(frontAngle-backAngle)*direction/.66;
  const roll=MathUtils.clamp(curvature*velocity*velocity*.095,-.029,.029);
  return {...state,x:at.x,z:at.z,yaw,forward,side,door:0,
    velocity,roll};
}
