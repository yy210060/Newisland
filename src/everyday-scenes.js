import {blend,cycle,mix,pulse} from './activity-clock.js';
import {brass,ink,staff,teal,wood} from './workshop.js';
import {campusFootprint} from './entrances.js';

// The reader can put the book on the table and answer a neighbour.
// Their turns and the page animation share the simulation clock.
function parkBench({book},{hands,p,t,left,right}){
  const answer=cycle(t,30);
  const chat=pulse(answer,12,26,1.4);
  const speak=p.job.reader?pulse(answer,18,24):pulse(answer,13,17);
  hands.tilt=.24*(1-chat)+.065*Math.sin(3*t)*chat;
  hands.look=.06*Math.sin(t*.91);
  p.speech=speak;
  if(p.job.reader){
    book(.37,.216,Math.min(answer,12));
    left(-.14,.405,.15);
    const page=pulse(answer,0,2.9,1.45)+pulse(answer,9,11.9,1.45);
    right(.127-.212*page,.417+.091*Math.sin(Math.PI*page)+.18*speak,.19);
  }else{
    left(-.16,.314,.03);
    right(.174+.025*Math.sin(t*4)*speak,.316+.268*speak,.062+.118*speak);
    hands.look+=.44*(1-chat);
  }
}

function stretch(g,{hands,left,right,t}){
  const u=cycle(t,20);
  const inhale=pulse(u,1,9,2.7)+pulse(u,11,19,2.7);
  const arc=inhale*Math.PI*.85;
  const x=.163+.245*Math.sin(arc),y=.545-.25*Math.cos(arc);
  hands.tilt=-.19*inhale;
  hands.look=.24*Math.sin(t*.7)*inhale;
  left(-x,y,.06);right(x,y,.06);
}

function rainGear({D,B,O},{hands,p,left,right}){
  // Retract the canopy before crossing the drip edge. The shaft stays
  // attached to the same hand and rotates down as the walker stops.
  const spread=blend(p.z,p.station.z+.72,p.station.z+1.44);
  const y=.392+.218*spread;
  left(-.174,.32,.04-.075*p.motion*Math.sin(p.phase));
  right(.207,y,.133);
  hands.tilt=.09*spread;
  D(wood,.207,y+.169,.133,.015,.58,.015);
  D(brass,.207,y-.105,.133,.033,.107,.033);
  const radius=mix(.09,1.086,spread);
  O(teal,.207,y+.454,.133,radius,.16*spread+.312*(1-spread),radius);
  D(ink,.207,y+.554,.133,.045,.055,.045);
  B(brass,.207,y+.395,.133+.482*spread,.102,.019,.046);
}
const [,campusZ,,depth]=campusFootprint;
const shelterZ=campusZ+depth/2+.5;
function outside(p,a,day){
  const h=day?.hour??12;
  p.hidden=h<6||h>=20||Boolean(day?.rain);
}
export const everydayStaff=[
  staff('care-island','reader',5.09,3.32,0,{
    action:'talk',reader:true,seat:true,desk:[.36,.55,.252,.35],perform:parkBench,update:outside
  },1.11),
  staff('care-island','neighbour',5.09,4.32,Math.PI,{action:'talk',perform:parkBench,update:outside},1.13),
  staff('care-island','coach',5.09,5.56,1.05,{action:'warmup',perform:stretch,update:outside},1.15),
  staff('beach-island','traveller',-3.25,.54,0,{
    action:'shore',barefoot:true,path:[[-3.25,.54],[-1.16,.54]],period:24,away:13,pace:.56,
    break:'shore',look:0,update:outside
  },1.17),
  staff('soochow','student',3.51,shelterZ,0,{
    action:'shelter',carry:true,period:80,away:16,pace:.71,
    // Turn toward the fountain before the open umbrella reaches the east gate pier.
    path:[[3.51,shelterZ],[3.51,5.03]],look:.23,perform:rainGear,
    update(p,a,day){p.hidden=!day?.rain;}
  },1.16)
];
