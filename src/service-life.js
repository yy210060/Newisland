import {cycle,pulse} from './activity-clock.js';
import {ink,brass,teal,white,red,blue,wheels,sheet,phone,radio,roomStaff,staff} from './workshop.js';

function medicineCart(g,{t,left,right,p,wave,hands}){
  const {B,D}=g;
  const turn=p.motion?p.phase*2.35:0;
  wheels(g,0,.358,.171,.11,turn);
  for(const y of [.139,.435]){
    B(teal,0,y,.358,.436,.04,.287);
    B(white,0,y+.019,.358,.418,.013,.282);
  }
  for(const x of [-.19,.19]){
    D(ink,x,.26,.258,.024,.42,.024);
    D(ink,x,.26,.462,.024,.42,.024);
    B(white,x*.5,.214,.363,.135,.095,.171);
  }
  const check=pulse(cycle(t,16),6,11)*p.work;
  B(ink,0,.448,.205,.46,.026,.033);
  for(const s of [-1,0,1]){
    const x=s*.118,h=.51+(s===1?check*.136:0),z=.363-(s===1?check*.184:0);
    D('#bad6d3',x,h,z,.081,.101,.081);
    D(s===0?red:teal,x,h+.062,z,.073,.025,.073);
  }
  left(-.162,.46,.198);right(.159-.041*check,.456+check*.196,.20+wave*.012);
  hands.tilt=.18+.16*check;
}
function chart(g,{left,right,t,hands,wave}){
  const check=pulse(cycle(t,14),7,13);
  hands.tilt=.33-.2*check;hands.look=.28*check;
  left(-.135,.473,.186);sheet(g,-.055,.476,.223,-.34);
  right(.082+.028*wave,.54,.174+.026*wave);
  g.rod(ink,[.077,.53,.193],[.154,.632,.14]);
}
function dispatch(g,s){
  const {left,right,t,wave,hands}=s;
  const f=pulse(cycle(t,20),7,13);
  left(-.089,.622+.01*wave,.27);
  right(.12,.62+.014*Math.sin(11*t),.27);
  if(f>.2)radio(g,s);
  hands.look=.19*wave;hands.tilt=.23-.13*f;
}
function patrol(g,s){
  const {t,left,right,hands,wave}=s;
  const phase=cycle(t,24);
  if(phase<9){radio(g,s);hands.look=wave*.33;}
  else{
    left(-.31,.512,.04);right(.28,.62+.14*wave,.123);
    g.rod(red,hands.R,[.38+.078*wave,.91+.086*wave,.139],.046);
    g.rod(white,hands.R,[.30,.697+.126*wave,.128],.051);
  }
}
function hoseRack({B,R,D}){
  B(ink,-.31,.22,.31,.059,.438,.072);B(red,-.31,.04,.31,.30,.074,.20);
  for(let i=0;i<6;i++)R(i%2?red:'#ffc667',-.31,.44,.32,.43-i*.049,.43-i*.049,.36,0,0,0);
  D(ink,-.31,.44,.32,.088,.126,.088,Math.PI/2);
}
function hose(g,{p,left,right,hands,t,wave}){
  const f=pulse(cycle(t,28),9,17,1.3),{rod,O}=g;
  const end=[.082,.45+.225*f,.417];
  left(-.042,.445+.145*f,.226);right(.131,.405+.122*f,.194);
  rod(red,[-.31,.253,.322],[0,.105,.17],.051);
  rod(red,[0,.105,.17],hands.R,.051);rod(ink,hands.R,end,.074);
  rod(brass,[.097,end[1]-.052,.364],end,.082);
  hands.tilt=.28-.31*f;
  if(!p.still && f>.04)for(let i=0;i<26;i++){
    const v=cycle(t*1.18+i/26,1);
    const y=end[1]+.79*v-1.44*v*v;
    O(i%3?'#89d1e7':'#efffff',end[0]+v*.096*wave,y,end[2]+v*.95,.033*f,.042*f,.069*f,-v);
  }
}
function luggage(g,s){
  const {B,D}=g,{p,hands,right,left,t,wave}=s;
  const a=cycle(t,23);
  const check=pulse(a,1,12)*p.sit;
  const x=.285,z=-.064-.143*p.motion;
  B('#ca633e',x,.17,z,.164,.26,.206);
  for(let i=-1;i<2;i++)B(brass,x+.084,.165,z+i*.056,.014,.204,.012);
  wheels(g,x,z,.062,.063,p.phase*3,.033);
  for(const side of [-1,1])D(ink,x,.352-.042*p.sit,z+side*.041,.012,.147,.012);
  B(ink,x,.426-.042*p.sit,z,.025,.023,.117);
  right(x,.423-.042*p.sit,z);left(-.097,.41+.052*check,.139);
  phone(g,-.08,.463+.052*check,.138);
  hands.tilt=.41*check;hands.look=.26*wave*(1-check);
}
function gate({B,D}){
  B(teal,0,.24,.26,.61,.47,.256);
  B(white,0,.484,.26,.66,.042,.304);
  D(ink,-.16,.596,.28,.04,.21,.04);
  B(ink,-.16,.69,.284,.272,.185,.034);
  B(blue,-.16,.692,.266,.252,.162,.009);
  for(let n=0;n<3;n++)B(white,-.16,.744-n*.048,.26,.198,.01,.005);
}
function checkin(g,{p,t,left,right,wave,hands}){
  const a=cycle(t,13);
  const f=p.boarding?1:pulse(a,6,11);
  left(-.09,.543+.01*wave,.157);right(.105,.527+.124*f,.187+.134*f);
  g.B(white,...hands.R,.16,.015,.107,-.08);
  g.B(teal,hands.R[0],hands.R[1]+.008,hands.R[2]+.023,.148,.006,.016);
  hands.look=.29*wave;
}
function rehab({B,D},{t,left,right,hands}){
  for(const x of [-.272,.272]){
    D(teal,x,.24,.226,.032,.48,.032);
    D(ink,x,.474,.16,.034,.478,.034,Math.PI/2);
  }
  const u=cycle(t,9);
  left(-.272,.486,.16);right(.272,.486+.39*pulse(u,1,6),.16);
  hands.tilt=.13*Math.sin(t);
}
const deskJob={action:'dispatch',seat:true,chair:true,perform:dispatch,update:p=>p.seatHeight=.391/1.23};
export const serviceScenes={
  'care-island':[
    {action:'supply',perform:medicineCart,carry:true,period:60,away:22,angle:1.31},
    {action:'chart',perform:chart,angle:.96,break:'consult',period:80}
  ],
  'civic-services-island':[
    {action:'patrol',perform:patrol,break:'radio',angle:.38,period:60},
    {action:'training',fixture:hoseRack,perform:hose,angle:1.35,period:120,
      update:p=>{p.bend=.086*pulse(cycle(p.beat,28),20,27)*p.work;}}
  ],
  'airport-island':[
    {action:'wait',carry:true,perform:luggage,seat:true,angle:.14,period:120,offset:0},
    {action:'counter',fixture:gate,perform:checkin,angle:3.12,period:120,offset:0}
  ]
};
export const serviceStaff=[
  roomStaff('police','civic-services-island','police',-4.83,2.555,0,1.64,deskJob),
  roomStaff('fire','civic-services-island','firefighter',5.558,2.956,0,1.64,deskJob),
  roomStaff('hospital','care-island','nurse',.42,-2.697,0,2.19,{...deskJob,chair:false,update:p=>p.seatHeight=.173}),
  roomStaff('hospital','care-island','doctor',1.24,-3.61,Math.PI,2.19,{action:'rounds',perform:chart,path:[[1.24,-3.61],[-.15,-3.61],[-.15,-4.78]],period:40,look:1.57}),
  roomStaff('airport','airport-island','traveller',-3.14,4.403,0,1.63,{action:'wait',seat:true,chair:true,carry:true,perform:luggage,path:[[-3.14,4.403],[-3.14,4.92],[-2.28,4.94]],offset:0,period:120}),
  roomStaff('airport','airport-island','crew',-1.72,4.82,0,1.64,{action:'counter',perform:checkin}),
  staff('care-island','neighbour',3.15,4.21,3.05,{action:'rehab',perform:rehab})
];
