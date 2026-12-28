import { CatmullRomCurve3, Vector3 } from 'three';
import { ranges } from './islands.js';
import { terrainSampler } from './terrain.js';
import { summitRoad } from './wuling-road.js';
import { cycle, pulse } from './activity-clock.js';
import { camera } from './village-duties.js';
import { staff, ink, red, brass, white } from './workshop.js';

function visitor(id,role,x,z,y,facing,scale,job){
  const actor=staff(id,role,x,z,facing,{y,period:80,...job},scale);
  actor.ground={...ranges.find(i=>i.profile===id),id};
  return actor;
}

// Two lanes with semicircular turns entirely inside the road shoulders.
// Sample both axles against the rendered relief, including the summit bend.
const road=summitRoad(), track=[];
for(const sign of [1,-1]){
  for(let i=0;i<=92;i++){
    const u=.5+sign*(i/92-.5)*.89;
    const p=road.getPointAt(u),dir=road.getTangentAt(u).multiplyScalar(sign);
    const cross=new Vector3(dir.z,0,-dir.x);
    track.push(p.clone().addScaledVector(cross,.49));
    if(i===92)for(let j=1;j<10;j++){
      const a=j*Math.PI/10;
      track.push(p.clone().addScaledVector(cross,.49*Math.cos(a)).addScaledVector(dir,.49*Math.sin(a)));
    }
  }
}
const path=new CatmullRomCurve3(track,true);
path.arcLengthDivisions=640;
const length=path.getLength(), period=60;
let sample;
function pedal(p,actor,signals){
  p.hidden=signals?.hour<6||signals?.hour>=18.5;
  if(p.hidden)return;
  sample??=terrainSampler(actor.ground);
  const t=p.still?.183:cycle(p.time,period)/period;
  const a=path.getPointAt(t),d=path.getTangentAt(t);
  const level=z=>sample(a.x+d.x*z*actor.scale,a.z+d.z*z*actor.scale)+.145;
  const back=level(-.295),front=level(.163);
  p.x=a.x;p.z=a.z;p.angle=Math.atan2(d.x,d.z);
  p.grade=-Math.atan2(front-back,.458*actor.scale);
  p.y=back+(front-back)*.295/.458;
  p.sit=1;p.seatHeight=.345;
  p.pedals={};
  const phase=t*Math.PI*2*Math.round(length/1.78);
  for(const side of [-1,1]){
    p.pedals[side]={reach:-.07+.064*side*Math.sin(phase),lift:.157+.064*side*Math.cos(phase),pitch:0};
  }
  p.spin=t*Math.PI*2*Math.round(length/(.29*actor.scale*Math.PI));
}
function bicycle(g,{hands,left,right,p}){
  hands.tilt=.12;
  left(-.154,.528,.114);right(.154,.528,.114);
  for(const z of [-.295,.163]){
    g.R(ink,0,.145,z,.29,.29,.213,0,Math.PI/2);
    g.R(white,0,.145,z,.255,.255,.096,0,Math.PI/2);
    const a=.103*Math.cos(p.spin),b=.103*Math.sin(p.spin);
    g.rod(brass,[0,.145+a,z+b],[0,.145-a,z-b],.011);
  }
  for(const [a,b] of [[[-.295,.145],[-.164,.33]],[[-.295,.145],[-.07,.155]],[[-.164,.33],[-.07,.155]],
    [[-.07,.155],[.094,.384]],[[-.164,.33],[.094,.384]],[[.163,.145],[.091,.515]]])
    g.rod(red,[0,a[1],a[0]],[0,b[1],b[0]],.024);
  g.B(ink,0,.343,-.164,.133,.034,.14);
  g.B(ink,0,.518,.11,.36,.028,.032);
  for(const side of [-1,1]){
    const foot=p.pedals[side];
    g.B(ink,.068*side,foot.lift,foot.reach,.082,.021,.08);
    g.rod(brass,[.046*side,.155,-.07],[.046*side,foot.lift,foot.reach],.018);
  }
}
function wave(g,{t,right,hands}){
  const f=pulse(cycle(t,17),3,10,1);
  hands.look=-.28*(1-f);
  right(.18+.092*f*Math.sin(t*4),.33+f*.535,.069+f*.08);
}
function daylight(p,actor,day){p.hidden=day?.hour<6||day?.hour>=19;}

// Parent photographing a child on the timber arc, clear of the hiker and steps.
export const visitors=[
  visitor('hehuan','reporter',1.64,4.87,8.37,0,1.16,{action:'photo',perform:camera,update:daylight}),
  visitor('hehuan','pupil',1.68,7.31,8.37,Math.PI,.93,{action:'wave',perform:wave,update:daylight}),
  visitor('hehuan','student',track[0].x,track[0].z,8.37,0,1.12,
    {action:'cycle',fixed:true,path:track.filter((_,i)=>i%12===0).map(p=>[p.x,p.z]),update:pedal,perform:bicycle}),
  visitor('tashan','traveller',3.67,10.92,7.795,-.16,1.09,
    {action:'photo',perform:camera,update:daylight}),
  visitor('qixing','reporter',5.99,-5.87,7.63,2.43,1.08,
    {action:'photo',perform:camera,update(p,a,d){p.hidden=d?.hour<8||d?.hour>=22;}})
];
