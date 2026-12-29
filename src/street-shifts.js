import { staff, white, ink, wood, brass, teal } from './workshop.js';
import { cycle, pulse } from './activity-clock.js';
import { demonstration, marketHours } from './street-stalls.js';
import { ateliers } from './district-ateliers.js';

const [cx,cz]=ateliers.soochow, [mx,mz]=ateliers.migration, [dx,dz]=ateliers.disability;
const during=(start,end)=>(p,actor,day)=>{
  const hour=day?.hour??12;
  p.hidden=hour<start||hour>=end;
};

function sweep({rod,B},{p,left,right,hands,t}){
  const x=.214*Math.sin(t*3.2)*(1-p.motion);
  const base=[x,.055,.335],grip=[.157,.754,.186];
  rod(wood,base,grip,.026);
  B(teal,x,.079,.335,.23,.051,.069);
  for(let i=-3;i<=3;i++)B(brass,x+i*.031,.038,.335,.027,.063,.057);
  right(.122+x*.24,.586,.222);
  left(.059+x*.47,.426,.254);
  hands.tilt=.26;hands.look=x;
}

function serve({D,mug},{hands,left,right,t}){
  const offer=pulse(cycle(t,40),13,27,1.5);
  const y=.475-.066*offer,z=.219+.138*offer;
  D(wood,0,y,z,.319,.024,.313);
  mug(-.063,y+.07,z);
  mug(.062,y+.07,z);
  left(-.132,y-.021,z);right(.132,y-.021,z);
  hands.tilt=.08+.16*offer;
}

function chat({mug,book},{hands,left,right,p,t}){
  const lead=p.job.lead;
  const beat=cycle(t,12),wave=pulse(beat,lead?1:6,lead?5:10,.6);
  const sip=pulse(beat,lead?7:2,lead?10:5,1);
  const reading=lead?pulse(cycle(t,36),11,18,1.1):0;
  if(lead)book(.378,.256,cycle(t,36)-12);
  hands.tilt=.058*Math.sin(t*3)*(1-wave)-.055*sip+.31*reading;
  hands.look=.072*Math.sin(t)*(1-reading);
  p.speech=wave*(1-reading);
  left(-.133,.427+.155*p.speech,.176+.044*reading);
  right(.254-.178*sip,.411+.132*sip,.208-.12*sip);
  mug(.217-.178*sip,.424+.126*sip,.208-.12*sip);
}

function prepareFood({B,D,O},{p,hands,left,right,t,wave}){
  const sandwich=p.job.food==='sandwich';
  const y=.524+.038*wave;
  hands.tilt=.19+.067*wave;
  left(-.087,y,.172);right(.093,y+.044,.182);
  if(sandwich){
    B(white,0,y,.191,.246,.015,.159);
    O('#e6a74e',0,y+.049,.191,.211,.086,.098);
    B('#67a74e',0,y+.041,.217,.197,.014,.063);
  }else{
    D(white,-.03,y+.026,.187,.099,.127,.099);
    D(ink,-.03,y+.086,.187,.084,.014,.084);
    D(brass,.002+.021*Math.sin(t*5),y+.136,.196,.012,.141,.012,.124,0,-.378);
  }
}

const sweeping=(x,z)=>staff('soochow','worker',x,z,0,{
  action:'sweep',path:[[x,z],[x+3.3,z+.03]],look:.09,carry:true,perform:sweep,
  period:32,away:17,offset:2,pace:.5,
  update(p,actor,day){
    const h=day?.hour??12;
    p.hidden=!(h>=5.5 && h<9 || h>=16 && h<19);
  }
},1.18);
const classmate=(i)=>staff('soochow','student',4.92,-6.97+i*.86,-1.57,{
  action:'watch',path:[[4.92,-6.97+i*.86],[1.6,-6.97+i*.86],[-1.68,-6.95+i*.86]],
  period:30,away:15,offset:i*.67,pace:.86,
  update(p,actor,day){
    const h=day?.hour??12;
    p.hidden= !(h>=7 && h<9 || h>=11.5 && h<13.5 || h>=16 && h<18.5);
  }
},1.14);

// All work marks are island-local. The barista takes the aisle beside the
// table. The opposing guests face one another and share a single tabletop.
export const streetStaff=[
  sweeping(-7.27,-6.74),
  classmate(0),classmate(1),
  ...[-1,1].map(s=>staff('soochow',s<0?'reader':'student',cx-.86,cz+.342+s*.361,s<0?0:Math.PI,{
    action:'chat',lead:s<0,seat:true,desk:s<0?[.36,.685,.307,.384]:null,
    perform:chat,update:during(8,19)
  },1.17)),
  staff('soochow','vendor',cx-.096,cz+.342,-Math.PI/2,{
    action:'serve',period:40,away:16,carry:true,perform:serve,look:Math.PI,
    path:[[cx-.096,cz+.342],[cx+.793,cz+.342],[cx+.793,cz-.112]],update:during(8,19)
  },1.16),
  ...[-1,1].map(s=>staff('migration','vendor',mx+s*.94,mz+.266,Math.PI,{
    action:'prepare',food:s<0?'sandwich':'coffee',perform:prepareFood,
    update:during(...marketHours[s<0?0:1])
  },1.17)),
  staff('disability','designer',dx+.958,dz+.527,-1.57,{
    action:'watch',path:[[dx+.958,dz+.527],[dx,dz+.527],[dx,dz-.794]],
    period:demonstration.period,away:demonstration.away,look:0,pace:.58,update:during(demonstration.start,demonstration.end)
  },1.15)
];
