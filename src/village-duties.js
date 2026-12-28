import {northHill} from './north-hill-site.js';
import {cycle,mix,pulse} from './activity-clock.js';
import {staff,ink,brass,red,teal,white,wood,blue} from './workshop.js';
import {partners} from './shared-work.js';
import {scope} from './town-life.js';
import {planter,water} from './seaside-duties.js';

const village='red-tile-village';
function wheel(g,p){
  const f=pulse(cycle(p.beat,40),4,38,6),h=.089+.131*f;
  const z=.274;
  g.D(ink,0,.107,z,.176,.214,.176);
  g.D(wood,0,.234,z,.396,.053,.396);
  g.B(brass,0,.262,z,.373,.01,.026,0,p.beat*4);
  const clay='#b76343';
  g.O(clay,0,.264+h*.45,z,.213,h,.213);
  g.D(clay,0,.264+h*.75,z,.115,h*.52,.115);
  g.D('#824337',0,.271+h,z,.113,.008,.113);
  g.R('#e6a068',0,.27+h,z,.15,.15,.154,Math.PI/2);
  for(const d of [-1,1])g.R(teal,0,.258+h*(.49+d*.071),z,.212,.212,.061,Math.PI/2);
}
function sculpt(g,{hands,left,right,t,wave}){
  const f=pulse(cycle(t,40),4,38,6);
  const y=.311+.104*f+.03*wave;
  left(-.112,y,.225);right(.099,y+.031,.224);hands.tilt=.397-.08*f;
}
function weigh(g,{hands,left,right,t,wave}){
  const f=pulse(cycle(t,15),2,12,2);
  const x=mix(-.16,.099,f),h=.518+.067*f+.11*Math.sin(Math.PI*f);
  right(.124,.57+.024*wave,.19);left(x-.05,h,.24);
  g.B(blue,.111,.469,.29,.254,.09,.199);
  g.D(ink,.11,.526,.285,.233,.031,.233);
  g.B(white,.111,.461,.187,.167,.046,.009);
  for(let i=0;i<3;i++)g.O('#dc8348',-.206+.115*i,.48,.37,.108,.111,.106);
  g.O(brass,x,h,.264,.128,.128,.127);
  g.O(teal,x+.021,h+.065,.267,.068,.021,.032,0,0,.7);
  hands.tilt=.36;hands.look=x*1.3;
}
function ceramics(g,{hands,left,right,t,wave}){
  const f=pulse(cycle(t,18),3,14,2);
  const y=.46+.162*f;
  hands.tilt=.336-.24*f;hands.look=.12*wave;
  right(.154,y,.204);left(-.047,y,.212);
  g.O(teal,.057,y,.233,.169,.173,.17);
  g.D(blue,.057,y+.091,.233,.084,.066,.084);
  g.R(white,.057,y+.123,.233,.105,.105,.066,Math.PI/2);
  for(const s of [-1,1])g.D(wood,s*.238,.463,.34,.125,.127,.125);
}
function traveller(g,{hands,t,p,left,right,wave}){
  const walking=p.motion>0;
  const f=walking?0:pulse(cycle(t,16),5,13);
  right(.213,.361,.055);left(-.156,.406+.187*f,.131+.05*f);
  g.B(white,-.15,.414+.187*f,.151+.05*f,.113,.068,.022,-.42);
  g.B(blue,.252,.162,.043,.147,.255,.183);
  g.B(brass,.252,.162,.043,.154,.026,.187);
  for(const s of [-1,1]){
    g.D(ink,.252,.041,.043+s*.065,.062,.163,.062,0,0,Math.PI/2);
    g.D(ink,.247,.321,.043+s*.036,.016,.098,.016);
  }
  g.B(ink,.231,.368,.043,.058,.019,.094);hands.tilt=.05+.29*f;hands.look=-.175*f+.06*wave;
}
export function camera(g,{hands,t,left,right,wave}){
  const f=pulse(cycle(t,17),2,12,1.36),y=.469+.263*f;
  hands.tilt=.29-.27*f;hands.look=.09*wave*(1-f);
  right(.137,y,.19);left(-.128,y,.18);
  g.B(ink,0,y,.212,.259,.137,.119);
  g.D(ink,0,y,.296,.111,.094,.111,Math.PI/2);
  g.D(blue,0,y,.346,.082,.014,.082,Math.PI/2);
  g.B(red,.085,y+.048,.276,.032,.023,.01);
}
function board(g,p,{t}){
  g.desk(.349,.62,.332,.476);
  g.B('#e9ae65',0,.36,.332,.439,.022,.439);
  for(let i=-3;i<=3;i++){
    g.B(wood,0,.373,.332+i*.06,.374,.005,.007);
    g.B(wood,i*.06,.373,.332,.007,.005,.374);
  }
  // One stone for each player, in alternation. Clear the board between games.
  for(let i=-2;i<=2;i++)for(const side of [-1,1]){
    g.D(side<0?ink:white,i*.06,.387,.332+side*(i%2?.12:.06),.053,.024,.053);
  }
  for(const s of [-1,1]){
    const f=pulse(t,s<0?12:22,35,1.2);
    g.D(s<0?ink:white,s*.12,.39+.091*Math.sin(f*Math.PI),.332+s*(.17-.17*f),.052,.023,.052);
  }
}
function play(g,{hands,left,right},i,a){
  const f=i?a.reply:a.show;
  hands.tilt=.34;left(-.146,.385,.131);right(-.11*f,.415+.039*f,.142+.154*f);
}
function cycleRepair(g,{hands,left,right,wave,t}){
  for(const s of [-1,1]){
    const x=s*.243;
    g.R(ink,x,.197,.285,.392,.392,.242);
    for(let j=0;j<4;j++)g.B(white,x,.197,.285,.31,.012,.012,0,0,j*Math.PI/4+(s>0?t:0));
    g.rod(teal,[x,.197,.285],[-.091,.422,.285],.033);
    g.rod(teal,[x,.197,.285],[.169,.472,.285],.03);
  }
  g.B(ink,-.091,.434,.285,.122,.034,.078);
  g.B(ink,.17,.472,.285,.034,.034,.19);
  left(-.114,.435,.245);right(.186+.05*wave,.283,.204);
  g.rod(ink,hands.R,[.243,.196,.285],.035);hands.tilt=.37;
}
function tend(g,{hands,left,right,wave,t}){
  const f=pulse(cycle(t,16),1,10,2);
  hands.tilt=.33;left(-.14,.297,.123);right(.151,.28+.047*wave,.193);
  g.rod(wood,hands.R,[.14,.064,.317],.031);
  g.B(ink,.14,.067,.327,.084,.081,.023,-.42);
  for(let i=-2;i<=2;i++){
    const x=i*.125;
    g.O(wood,x,.036,.402,.172,.086,.233);
    for(const s of [-1,1])g.O('#74a457',x+.022*s,.103+f*.025,.38,.041,.12+.04*f,.074,0,0,-s*.64);
  }
}
const market={action:'weigh',perform:weigh,desk:[.42,.648,.315,.294]};
const ceramicsShop={action:'ceramics',perform:ceramics,desk:[.398,.65,.31,.282]};
const photo={action:'camera',perform:camera};
export const villageScenes={
  okinawa:[
    {...ceramicsShop,angle:0,path:[[-4.75,.1],[-2.99,.1]]},
    {action:'potter',seat:true,fixture:wheel,perform:sculpt,path:[[10.55,3.4],[11.26,1.795]]},
    {action:'suitcase',carry:true,perform:traveller,period:80}
  ],
  [village]:[
    {...ceramicsShop,angle:Math.PI},
    {action:'water',perform:water,fixture:planter,path:[[3.05,-9.05],[1.29,-9.05]],angle:Math.PI}
  ]
};
export const villageStaff=[
  ...partners([6.4,7.95,Math.PI/2,-1.44,-1.12],board,play,{seated:[0,1]}).map((job,i)=>
    staff(village,i?'reader':'neighbour',...job.path[0],job.angle,job,1.30)),
  staff(village,'vendor',-8.9,8.8,0,market),
  staff(village,'engineer',-12.25,2.05,Math.PI,{action:'repair',perform:cycleRepair,update:p=>{p.bend=.095;}}),
  staff(village,'gardener',-3.1,13.25,0,{action:'garden',perform:tend,update:p=>{p.bend=.12;}}),
  staff('okinawa','vendor',3,-4.8,Math.PI,market),
  staff('okinawa','traveller',10.2,-7.3,2.993,photo),
  staff('okinawa','ranger',...northHill.ranger,{y:northHill.deck,action:'scope',perform:scope})
];
