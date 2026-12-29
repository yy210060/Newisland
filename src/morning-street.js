import {staff,white,brass,ink,teal} from './workshop.js';
import {cycle,pulse} from './activity-clock.js';

// Hours are Taipei local time, as supplied by the scene clock. These
// routes use the open strips beside the promenade and the reading garden.
const outside=(start,end,evening)=>(p,actor,day)=>{
  const hour=day?.hour??12;
  p.hidden=Boolean(day?.rain)||!(hour>=start&&hour<end||evening&&hour>=16.5&&hour<20);
};

function jog({B},{hands,left,right,p}){
  const run=p.motion,swing=run*Math.cos(p.phase-.35),watch=1-run;
  const x=-.18+.135*watch,y=.46+.109*watch-.059*swing,z=.122-.127*swing+.06*watch;
  left(x,y,z);
  right(.18-.097*watch,.46+.059*swing+.091*watch,.122+.127*swing+.066*watch);
  B(ink,x-.039,y+.007,z,.057,.054,.061);
  B(brass,x-.039,y+.035,z,.04,.006,.036);
  hands.tilt=.082+.35*watch;
  hands.look=-.23*watch;
}

// Four separate paw contacts. The hind foot precedes the same-side forefoot;
// while in stance its backward travel cancels forward movement of the dog.
// Eight strides around a full turn keep the phase continuous across ±π.
const radius=.44, stride=2*Math.PI*radius/8;
function stroll({B,D,O,rod,joint},{p,hands,left,right,t}){
  const x=radius,z=.05;
  const turning=Math.abs(Math.sin(2*p.angle));
  const motion=Math.max(p.motion,turning);
  const phase=p.phase*.72/(2*Math.PI*stride)-p.angle*radius/stride;
  const sniff=(1-motion)*pulse(cycle(t,5),.12,4.7,1.3);
  const bob=.008*Math.sin(phase*Math.PI*4)*motion;
  const fur='#bd7137',shadow='#934926';
  left(-.179,.324,.041-.11*Math.cos(p.phase-.35)*p.motion);
  right(.221,.44+.016*Math.sin(t*2),.143);
  hands.look=.57*(1-p.motion);
  hands.tilt=.36*(1-p.motion)+.06;
  // The leash terminates at the collar and dips most at the midpoint.
  let a=hands.R;
  for(let i=1;i<=6;i++){
    const u=i/6,b=[hands.R[0]*(1-u)+x*u,hands.R[1]*(1-u)+(.248+bob)*u-.34*u*(1-u),.143+.013*u];
    rod(teal,a,b,.012);
    a=b;
  }
  O(fur,x,.18+bob,z,.19,.197,.369);
  O(white,x,.146+bob,z+.046,.164,.145,.284);
  for(const side of [-1,1])for(const end of [-1,1]){
    const f=cycle(phase+(side===1?.5:0)-(end===1?.19:0),1);
    const swing=Math.max(0,(f-.61)/.39);
    const reach=f<.61?.305-f:.61*(swing*swing*(3-2*swing)-.5);
    const ax=x+.054*side,az=z+.106*end;
    const foot=.024+.044*Math.sin(Math.PI*swing)*motion;
    const toe=az+stride*reach*motion;
    rod(fur,[ax,.161+bob,az],[ax,foot,toe],.055);
    O(white,ax,foot,toe+.012,.061,.048,.079);
  }
  const wag=.044*Math.sin(t*6.1);
  rod(fur,[x,.192+bob,z-.13],[x+wag,.302+bob,z-.216],.058);
  O(white,x+wag,.3+bob,z-.197,.071,.069,.091);
  D(teal,x,.235+bob,.156,.177,.029,.158);
  O(brass,x,.219+bob,.235,.034,.035,.017);
  joint(x,.226+bob,.156,.09+sniff*1.10,.12*Math.sin(t*4)*sniff);
  O(fur,0,.072,.06,.218,.212,.211);
  O(white,0,.034,.137,.154,.098,.097);
  O(ink,0,.059,.184,.049,.036,.025);
  for(const s of [-1,1]){
    B(shadow,s*.074,.156,.041,.064,.098,.048,0,0,-s*.31);
    O(ink,s*.049,.088,.151,.025,.033,.019);
  }
  joint(0,0,0);
}

export const morningStaff=[
  staff('environment','coach',7.75,-.25,0,{
    action:'jog',carry:true,path:[[7.75,-.25],[0,7.5]],look:-.87,
    period:24,away:19,pace:1.54,perform:jog,update:outside(5.5,9.5,false)
  },1.15),
  staff('leisure-island','neighbour',-7,7.25,0,{
    action:'stroll',carry:true,path:[[-7,7.25],[-.5,7.25]],look:0,
    period:32,away:24,pace:.76,perform:stroll,update:outside(6,10,true)
  },1.12)
];
