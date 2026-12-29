import {staff,ink,red,teal,white,brass,phone} from './workshop.js';
import {cycle,pulse} from './activity-clock.js';

function courier({B,rod}, {hands,left,right,p,t}){
  const check=(1-p.motion)*pulse(cycle(p.time,36),3.5,12,1.15);
  const swing=p.motion*Math.sin(p.phase)*.096;
  hands.tilt=.46*check;
  hands.look=.18*check;
  B(teal,0,.455,-.192,.337,.32,.235);
  B('#54be97',0,.599,-.192,.348,.057,.248);
  for(const side of [-1,1]){
    rod(ink,[side*.104,.459,-.16],[side*.12,.61,.012],.038);
    B(white,side*.171,.387,-.193,.009,.031,.228);
  }
  B(white,0,.388,-.314,.335,.033,.012);
  B(brass,0,.492,-.314,.124,.046,.013);
  left(-.18,.327,.04+swing);
  right(.18-.062*check,.327+.194*check,.04-swing+.146*check);
  if(check>.12)phone({B},...hands.R);
}

// Each toss crosses in two beats and lands on the opposite palm.
// Both palms dip before the next throw. The balls stay on the plaza side.
export function toss(time,index){
  const pass=cycle(time/.48-index,6),side=index%2===0?1:-1;
  const beat=pass%3,sign=pass<3?side:-side;
  const u=Math.min(1,beat/2.5);
  return [sign*.221*(1-2*u),.435+.789*4*u*(1-u)-.059*Math.sin(Math.PI*Math.max(0,beat-2.5)*2),.214];
}
function juggling({O,B}, {left,right,hands,p}){
  const t=p.time;
  const lift=s=>.389-.059*Math.sin(Math.PI*Math.max(0,cycle(t/.48-s,2)-1.5)*2);
  left(-.221,lift(1),.214);right(.221,lift(0),.214);
  hands.tilt=-.24-.066*Math.sin(t*4);hands.look=.18*Math.cos(t*3);
  for(let i=0;i<3;i++)O([red,brass,teal][i],...toss(t,i),.106,.106,.106);
  B(red,0,.546,.106,.133,.043,.033);
  B(brass,0,.546,.126,.036,.037,.013);
}
export const streetPerformers=[
  staff('mall-island','courier',9.25,-7,-1.57,{
    action:'deliver',carry:true,path:[[9.25,-7],[9.25,1]],look:-1.57,period:36,away:22,offset:18,
    pace:1.08,perform:courier,update(p,a,day){
      const hour=day?.hour??12;
      p.hidden=!(hour>=11 && hour<14||hour>=17 && hour<21);
    }
  },1.17),
  staff('expression','performer',0,6.25,Math.PI,{
    action:'juggle',perform:juggling,update(p,a,day){
      const h=day?.hour??12;
      p.hidden=!!day?.rain||!(h>=11.5 && h<14||h>=16 && h<19);
    }
  },1.16)
];
