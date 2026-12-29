import {venueHours} from './venue-clock.js';
import {groundById} from './islands.js';
import {partners} from './shared-work.js';
import {staff,roomStaff,ink,wood,blue,teal,red,white,brass,phone} from './workshop.js';
import {blend,mix,pulse,cycle} from './activity-clock.js';

function forum(g,p,a){
  g.desk(.365,.70,.332,.361);
  for(const i of [-1,0,1]){
    const x=i*.177;
    g.B([brass,'#8cd5c7','#ffad93'][i+1],x,.397,.352,.144,.024,.125,0,.17*i);
    g.B(ink,x,.411,.348,.087,.006,.011);
  }
}
function discuss(g,{left,right,hands,t,wave},i,a){
  const f=i?a.show:a.reply;
  hands.tilt=.28-.24*f;hands.look=.21*wave;
  left(-.105,.418+.056*wave,.154);
  right(.126,.435+.234*f,.117+.077*f);
  if(i)g.rod(red,hands.R,[.166,.539+.217*f,.066]);
  else phone(g,-.063,.486+.056*wave,.197);
}
function scroll(g,{hands,left,right,p,wave}){
  const look=Math.max(pulse(cycle(p.beat,18),7,12),p.notice??0);
  hands.tilt=.43-.83*look;hands.look=.12*wave;
  left(-.066,.442,.174);right(.069,.466+.015*wave,.17);phone(g,0,.49,.192);
}
function lever(g,{hands,left,right,p}){
  const at=p.arrival??.7;
  const y=.52+.122*at;
  left(-.166,.484,.154);right(.15,y,.18);
  g.rod(ink,[.165,.455,.264],hands.R,.026);
  g.O(red,.15,y,.176,.065,.065,.065);
  hands.look=.29*at;hands.tilt=.32-.69*at;
}
function consolePanel({B,D}){
  B(teal,0,.234,.261,.471,.45,.217);
  B('#ebca85',0,.46,.248,.494,.038,.235);
  for(let i=0;i<3;i++)D([teal,red,ink][i],-.172+i*.087,.489,.214,.055,.028,.055);
}
function scope(g,{hands,left,right,t,wave},drop=0,f=1){
  const yaw=.33*Math.sin(t*.65);
  const h=.735-drop-.24*(1-f);
  g.joint(0,h,.011,0,yaw);
  for(const s of [-1,1]){
    g.D(ink,.066*s,0,.254,.122,.2,.122,Math.PI/2);
    g.D(blue,.066*s,0,.355,.099,.018,.099,Math.PI/2);
  }
  g.joint(0,0,0);
  left(-.119+yaw*.22,h-.017,.243);right(.119+yaw*.22,h-.017,.243);
  hands.look=yaw;hands.tilt=.039*wave;
}
export {scope};
function drinks(g,{left,right,t,hands,wave}){
  const f=pulse(cycle(t,13),3,9);
  left(-.11,.546,.242);
  g.D('#f0c795',-.104,.538,.235,.087,.138,.087);
  right(.13-.134*f,.543+.157*f,.188);
  g.B(teal,.123-.124*f,.577+.159*f,.257,.139,.198,.122,-.1,0,.92*f);
  if(f>.71)g.rod('#f0b450',[-.055,.694,.257],[-.104,.581,.235],.014);
  hands.tilt=.192+.043*wave;
}
function iceCream(g,{hands,left,right,t,wave}){
  const a=pulse(cycle(t,10),3,6);
  const h=.352+.134*a,x=.143-.117*a;
  right(x,h,.152);left(-.19,.22,.07);
  g.D(wood,x,h+.031,.152,.064,.118,.064);
  g.O('#f6b7ad',x,h+.103,.152,.13,.14,.13);
  hands.tilt=.21-.31*a+.037*wave;
}
function grill(g,p){
  const {B,D,O}=g;
  g.desk(.425,.661,.321,.282);
  B(ink,0,.454,.322,.575,.05,.263);
  if(p.night){
    for(let i=-2;i<=2;i++)O('#ff8a2d',i*.093,.476,.319,.074,.028,.113);
  }
  for(let n=-4;n<=4;n++)B('#88939d',n*.058,.479,.32,.014,.018,.24);
  for(let i=-1;i<=1;i++){
    const f=cycle(p.beat+i*2,9),turn=blend(f,2,3);
    D(i===0?'#da8b43':'#d56036',i*.141,.508+.146*Math.sin(turn*Math.PI),.306,.119,.046,.12,turn*Math.PI);
    for(let n=0;n<3;n++){
      const v=cycle(f*.6+n*.333,1);
      O('#f8e4c3',i*.141+.022*Math.sin(v*7),.53+v*.24,.392,.023*(1-v),.039,.024);
    }
  }
}
function cook(g,{right,left,t,wave,hands,p}){
  const f=cycle(t,9),turn=blend(f,2,3);
  const h=p.job.room?.52:.417;
  const y=h+.097+.136*Math.sin(turn*Math.PI);
  right(.149,y,.156);left(-.167,h+.071,.151);
  for(const i of [-1,1])g.rod(ink,hands.R,[i*.024,y,.309],.015);
  hands.tilt=.29+.068*wave;
}
function windowShop(g,{p,left,right,hands,wave}){
  hands.tilt=.2+.14*wave;
  left(-.16,.373,.048);right(.162,.53+.083*wave,.218);
  g.B('#b06553',-.169,.216,.054,.149,.24,.195);
  g.R(white,-.169,.337,.054,.111,.134,.05,0,Math.PI/2);
}
function display(g){
  g.desk(.396,.73,.31,.284);
  for(const s of [-1,0,1]){
    g.B([blue,brass,red][s+1],s*.209,.51,.321,.155,.211,.157);
    g.B(white,s*.209,.518,.24,.083,.061,.012);
  }
}
// Match the three checkout marks in daily-activity.js. No extra shopper
// stands in a resident's lane, and the till remains usable after staff leave.
const mall=groundById.get('mall-island');
function service(p,actor,day){
  const hour=day?.hour??12;
  p.hidden=hour<venueHours.tower[0]||hour>=venueHours.tower[1];
  p.customer=!p.still && day?.positions?.some(v=>Math.abs(v.z-mall.z+1.85)<.03 &&
    Math.abs(v.x-mall.x-p.x)<.03 && Math.abs(v.y-1.66)<.14);
}
function shop(g,{hands,right,left,p,t,wave}){
  const scan=pulse(cycle(t,3.2),.3,2.9,.83);
  hands.tilt=p.customer?.12:.39;
  if(!p.customer){
    left(-.115,.57,.172);
    right(.085+.039*wave,.581,.213);
    g.B(ink,0,.562,.193,.252,.018,.147,.23);
    g.B(white,0,.581,.193,.218,.009,.122,.23);
    g.rod(teal,hands.R,[.098+.039*wave,.663,.166]);
    return;
  }
  const z=.215+.184*scan;
  right(.115,.714,z);
  left(-.106,.696,z);
  g.B('#c2744d',0,.739,z+.03,.19,.178,.123);
  g.R(wood,0,.829,z+.03,.101,.126,.08);
  g.B(white,0,.738,z+.097,.115,.055,.011);
}
function office(g,{p,left,right,wave,t,hands}){
  const work=p.job.action==='laptop',drink=pulse(cycle(t,21),14,19);
  hands.tilt=work?.214-.273*drink:.041;
  left(-.124,.53+.011*wave,.183);
  right(.127-.05*drink,.512+.118*drink,.184);
  if(work){
    g.B(ink,0,.502,.274,.278,.025,.173);
    g.B(blue,0,.597,.341,.272,.184,.016,-.21);
    g.mug(.193-.13*drink,.543+.116*drink,.204);
  }else{
    g.B(white,0,.737,.25,.748,.449,.03);
    for(let i=-2;i<=2;i++)g.B(i>0?teal:red,i*.108,.672,.231,.048,.145+.047*i,.019);
    right(.15*wave,.74,.214);
    g.rod(ink,hands.R,[.15*wave+.067,.79,.222]);
    hands.look=.45*wave;
  }
}
export const townScenes={
  plaza:partners([2.5,3.6,1.57,-1.62,-1.62],forum,discuss,{seated:[0,1]}),
  'leisure-island':[
    {action:'scope',perform:scope,period:80,angle:2.07},
    {action:'drinks',desk:[.411,.6,.313,.24],perform:drinks,period:120,angle:.32}
  ],
  'mall-island':[
    {action:'grill',fixture:grill,perform:cook,path:[[-.35,3.30],[-.35,4.91]],angle:-1.57,period:120},
    {action:'browse',fixture:display,perform:windowShop,path:[[2.45,2.15],[1.07,2.15]],angle:Math.PI,period:80}
  ]
};
export const townStaff=[
  staff('plaza','reader',4.45,3.50,-2.797,{action:'scroll',seat:true,perform:scroll}),
  staff('leisure-island','crew',-4.65,-2.05,Math.PI,{action:'operator',perform:lever,fixture:consolePanel}),
  staff('leisure-island','reader',.25,-.9,1.57,{action:'read',seat:true,desk:[]}),
  staff('leisure-island','student',.25,.86,.22,{action:'ice',seat:true,perform:iceCream}),
  roomStaff('market','mall-island','vendor',-4.75,2.11,Math.PI,1.63,{action:'grill',perform:cook}),
  roomStaff('office','mall-island','engineer',6.80,3.20,Math.PI,1.63,{action:'presentation',perform:office}),
  roomStaff('office','mall-island','lawyer',7.53,3.36,-1.77,1.63,{action:'watch'}),
  roomStaff('office','mall-island','student',8.03,5.84,Math.PI,1.63,{action:'laptop',perform:office}),
  ...[1.13,1.97,2.81].map(x=>roomStaff('tower','mall-island','vendor',x,-2.82,0,1.63,
    {action:'checkout',perform:shop,update:service}))
];
