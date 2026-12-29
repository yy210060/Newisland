import {MathUtils,Vector3} from 'three';
import {pathDistance,walkPosition} from './routes.js';
import {gardenDistrict} from './pet-home.js';
import {gardenLoop,verandaSite} from './cat-routine.js';
import {groundById} from './islands.js';

const loop=gardenLoop(),length=pathDistance(loop);
const {center,distance,bearing,entry}=verandaSite();
const bowlX=.70,bowlZ=-1.25;
const gate=distance+bowlX/Math.sin(bearing);
const gateZ=entry+bowlX/Math.tan(bearing);
const approach=bowlZ-gateZ;
const smooth=MathUtils.smoothstep,wrap=MathUtils.euclideanModulo;
const a=new Vector3(),b=new Vector3();
function lane(s,point){
  return walkPosition(loop,wrap(gate+s,length)/length,point).sub(center);
}
function facing(s,dir){
  lane(s-.24*dir,a);lane(s+.24*dir,b);
  return Math.atan2(b.x-a.x,b.z-a.z);
}
function turn(from,to,u){
  return from+Math.atan2(Math.sin(to-from),Math.cos(to-from))*u;
}

// Stride distance is measured on the original footpath. Only the bowl has a
// spur, directly south of its own gate, clear of the cat's separate aisle.
const route=[],ramp=.39;
let period=0,travel=0;
function add(part,duration){
  route.push({...part,start:period,end:period+duration,travel});
  period+=duration;
  travel+=part.length??0;
}
function walk(from,to,speed,spur=false){
  const dir=Math.sign(to-from),distance=Math.abs(to-from);
  add({from,dir,length:distance,speed,spur},distance/speed+ramp);
}
function pause(at,duration,from,to){
  add({pause:true,at,from,to},duration);
}
function outing(points,speed){
  const dir=Math.sign(points[0]);
  add({care:true},12);
  walk(approach,0,.88,true);
  pause(0,.96,Math.PI,facing(0,dir));
  let last=0;
  for(let i=0;i<points.length;i++){
    const at=points[i],next=points[i+1];
    walk(last,at,speed);
    const angle=facing(at,Math.sign(at-last));
    pause(at,next==null?1.05:1.8+i*.63,angle,next==null?0:facing(at,Math.sign(next-at)));
    last=at;
  }
  walk(0,approach,.88,true);
}
// A long circuit, a shorter walk up the west coast, then an eastern stroll.
// The final leg also defines the opening shot, approaching from the east.
outing([12,26,41,length],1.02);
outing([-9,-18,-6,0],.91);
outing([8,20,0],.96);
export const carerPeriod=period;
const strideRate=2*Math.PI/.74;
const firstVisit=14;
const departure=route.find(p=>p.speed&&!p.spur);
// Arc position of the campus tea stand on the southeast footpath.
export const teaStop=wrap(length-11.43429-gate,length);
export const parting=21;
const handoff=route.find(p=>p.speed&&!p.spur&&p.from<parting&&p.from+p.length>=parting);
export const readyClock=firstVisit+departure.start;
export const soloClock=firstVisit+handoff.start+ramp/2+(parting-handoff.from)/handoff.speed;
const campus=groundById.get(gardenDistrict);
const teaX=campus.x+7.6-center.x,teaZ=campus.z+7.05-center.z;

// The cat and its guide advance by exactly the same arc length, each
// measured from its own entrance. Keep both feet planted while looking back.
function together(care,out){
  const s=care.distance,stop=care.stop??0;
  const forward=facing(s,1);
  lane(s,a);
  out.x=a.x;out.y=a.y;out.z=a.z;
  out.phase=(departure.travel+s)*strideRate;
  out.angle=forward;
  out.motion=care.motion;
  out.watch=out.crouch=out.pour=0;
  if(stop>0){
    lane(s-(gate-distance),b);
    const back=Math.atan2(b.x-a.x,b.z-a.z);
    if(Math.abs(s-teaStop)<.001){
      const tea=Math.atan2(teaX-a.x,teaZ-a.z);
      const glance=turn(forward,tea,smooth(stop,0,.44));
      out.angle=turn(glance,back,smooth(stop,.55,1));
      out.watch=smooth(stop,.55,1);
    }else{
      // Choose a consistent shoulder even on a perfectly straight stretch,
      // where tiny floating-point changes could flip a 180-degree turn.
      const target=turn(forward-Math.PI,back,1);
      out.angle=forward+(target-forward)*smooth(stop,0,1);
      out.watch=smooth(stop,.35,1);
    }
    out.crouch=.46*smooth(stop,.57,1);
  }
  return out;
}

export function carerWalk(seconds,still=false,out={},care){
  out.pat=null;
  out.grip=0;
  out.sit=out.lapWatch=out.cradle=out.rub=out.dream=0;
  if(care?.lap||care?.away){
    out.pour=out.watch=out.crouch=0;
    return Object.assign(out,care.lap??care.away);
  }
  if(!still&&care?.distance!=null&&care.distance>=0){
    if(care.stop>0 && Math.abs(care.distance-teaStop)<.001)out.pat=care.pat??null;
    return together(care,out);
  }
  seconds=care?.clock??seconds;
  const time=still?6:wrap(seconds-firstVisit,period);
  let index=0;
  while(index<route.length-1 && route[index].end<=time)index++;
  const part=route[index],t=time-part.start,duration=part.end-part.start;
  let progress=0;
  out.motion=out.crouch=out.pour=out.watch=0;
  if(part.care){
    out.x=bowlX;out.y=0;out.z=bowlZ;
    out.watch=smooth(t,3.55,4.65)*(1-smooth(t,9.32,10.46));
    out.grip=smooth(t,.17,1)*(1-smooth(t,3.55,4.28));
    out.pour=smooth(t,1.04,1.8)*(1-smooth(t,2.88,3.55));
    out.crouch=still?.72:smooth(t,.04,.95)*(1-smooth(t,9.48,10.7))*(1-.22*out.watch);
    out.angle=-.616*out.watch+Math.PI*smooth(t,10.74,12);
  }else if(part.pause){
    lane(part.at,a);
    out.x=a.x;out.y=a.y;out.z=a.z;
    out.angle=turn(part.from,part.to,smooth(t,duration*.14,duration*.86));
  }else{
    // Integral of a short acceleration, constant cruise and braking.
    const left=duration-t;
    out.motion=Math.min(1,t/ramp,left/ramp);
    progress=t<ramp?part.speed*t*t/(2*ramp):left<ramp?
      part.length-part.speed*left*left/(2*ramp):part.speed*(t-ramp/2);
    const s=part.from+part.dir*progress;
    if(part.spur){
      out.x=bowlX;out.y=0;out.z=gateZ+s;
      out.angle=part.dir>0?0:Math.PI;
    }else{
      out.angle=facing(s,part.dir);
      lane(s,a);out.x=a.x;out.y=a.y;out.z=a.z;
    }
  }
  const laps=still?0:Math.floor((seconds-firstVisit)/period);
  out.phase=(laps*travel+part.travel+progress)*strideRate;
  return out;
}

// The carer makes his own plans at the window between outings. A shared
// visit only starts when the cat is already home at that time.
const windows=route.filter(p=>p.care).map(p=>firstVisit+p.start+9);
export function carerWindow(clock,dt){
  const t=clock%period;
  return windows.findIndex(at=>t<at&&t+dt>=at);
}
export function afterTrip(index){
  return windows[1+index%2]-9;
}
