import {blend,cycle,mix,pulse,turn} from './activity-clock.js';
import {placesById} from './places.js';

const court=placesById.get('court');
const [cx,cz]=court.local;
const x=3.22,z=5.14, facing=Math.atan2(cx+court.size[0]/2-.72-x,cz-z);
const hoop=[cx+court.size[0]/2-.72,1.65+1.29,cz];
const lob=(a,b,u,h)=>a.map((v,i)=>mix(v,b[i],u)+(i===1?4*h*u*(1-u):0));

export function courtDrill(seconds,still){
  const t=still?0:cycle(seconds);
  const face=turn(facing,Math.PI,pulse(t,215.5,226.5,1.25));
  const s=cycle(t,16);
  const p={x,z,y:1.65,angle:face,phase:0,motion:0,sit:0,action:'practice',beat:t,work:1};
  // Keep the basketball in island coordinates from fingertips to the hoop.
  const hand=(l,h,f)=>[x+l*Math.cos(face)+f*Math.sin(face),p.y+h,z+f*Math.cos(face)-l*Math.sin(face)];
  const f=cycle(s,1);
  const dribble=hand(.345,.126+.63*4*f*(1-f),.22);
  if(t>=216&&t<226){
    p.throwing=pulse(t,217,225);
    const from=hand(0,.72,.43),to=[3.22,2.27,3.72];
    const u=blend(t,217.7,219)-blend(t,222.5,223.8);
    p.ball=lob(dribble,lob(from,to,u,.155),pulse(t,216,226,1.5),0);
  }else{
    const lift=pulse(s,9.8,12.35,.7);
    const start=hand(0,1.11,.47);

    p.throwing=lift;
    if(s<10.8)p.ball=lob(dribble,start,blend(s,9.6,10.6),0);
    else if(s<11.95)p.ball=lob(start,hoop,(s-10.8)/1.15,1.01);
    else {
      const u=(s-11.95)/4.05,goal=hand(.345,.126,.22);
      const b=lob(hoop,goal,Math.min(1,u*1.32),0);
      b[1]=goal[1]+(u<.18?(hoop[1]-goal[1])*(1-(u/.18)**1.65):
        u<.64?.84*Math.sin(Math.PI*(u-.18)/.46):.46*Math.sin(Math.PI*(u-.64)/.36));
      p.ball=b;
    }
  }
  return p;
}
