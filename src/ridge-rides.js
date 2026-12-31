import {MathUtils, Vector3} from 'three';
import {ranges} from './islands.js';
import {forestLapSeconds} from './forest-rail.js';

const valley=ranges.find(r=>r.profile==='shamao');
const forest=ranges.find(r=>r.profile==='tashan');
const mod=(t,lap)=>(t%lap+lap)%lap;

// The rear coach is level with the boarding platform at 90% of the loop.
// Brake into a three-second stop, then ease away. The lap still takes 58 s.
// Feed the same clock to both cars, the signals and the camera.
export function forestService(seconds){
  const lap=forestLapSeconds, t=mod(seconds,lap);
  const edge=Math.min(t,lap-t);
  const ramp=2, dwell=1.5;
  const travel=Math.max(0,edge-dwell);
  const s=travel<ramp?travel*travel/(2*ramp):travel-ramp/2;
  const arc=s*lap/(lap-2*dwell-ramp);
  const station=(.9+2.69/99.119207754)*lap-55.55;
  return station+(t>lap/2?lap-arc:arc);
}

// The cable car is at its valley terminus during seconds 32–36.
// Take only complete circuits with time to walk back to the shuttle.
export function mountainConnection(site,start,duration,vehicles){
  const cable=site==='shamao';
  if(!cable && site!=='tashan')return;
  const car=cable?vehicles?.cable:vehicles?.coach;
  if(!car)return;
  const lap=cable?48:forestLapSeconds;
  const wait=3+mod((cable?34:0)-start-3,lap);
  if(wait+lap+3>duration)return;
  const island=cable?valley:forest;
  const [x,y,z]=cable?[-6,8.49,.44]:[-1.28,6.413,14.24];
  const stop=new Vector3(island.x+x,y+2.4,island.z+z);
  return {stop,sample(m,age){
    const remaining=duration-age;
    const step=MathUtils.smoothstep(Math.min(age,remaining),0,2.65);
    m.point.set(island.x+x+(cable?-.34:1.21)*step,y,island.z+z+(cable?2.28:0)*step);
    m.angle=age<2.65?(cable?0:Math.PI/2):remaining<2.65?(cable?Math.PI:-Math.PI/2):cable?-Math.PI/2:0;
    const boarding=age-wait;
    const exit=lap-boarding;
    if(boarding<0 || exit<0){
      m.label=boarding<0?(cable?'在烏來等候纜車':'在阿里山等候林鐵'):'步行前往觀景接駁機';
      return;
    }
    m.label=cable?'搭乘烏來纜車':'搭乘阿里山林鐵';
    m.onboard=true;
    m.vehicle=cable?'cable':'forest';
    // Sample the rendered carriage directly, including its vertical travel.
    const seat=car.position.clone();
    seat.x+=island.x;seat.z+=island.z;seat.y+=cable?-.88:.63;
    m.focus=m.point.clone().lerp(seat,MathUtils.smoothstep(Math.min(boarding,exit),0,1.14));
    m.point.copy(seat);
  }};
}
