import {staff,ink,red,brass,teal,wood,blue,white} from './workshop.js';
import {cycle,pulse,blend} from './activity-clock.js';
import {scope} from './town-life.js';

function mailbox({B,D}){
  D(wood,0,.251,.328,.072,.502,.072);
  B(teal,0,.524,.327,.438,.26,.216);
  B(ink,0,.568,.218,.322,.043,.009);
  B(white,0,.477,.214,.147,.061,.015);
  B(red,.225,.619,.333,.018,.184,.029);
  B(red,.225,.719,.309,.022,.044,.078);
}
function letters(g,{hands,left,right,t,wave}){
  const f=pulse(cycle(t,16),6,12,1.2);
  const h=.396+.163*f,z=.148+.16*f;
  right(.144-.04*f,h+.023,z-.068);left(-.162,.39,.124);
  g.B(white,.065-.05*f,h,z,.21,.013,.148);
  g.B(red,.129-.05*f,h+.008,z+.048,.043,.01,.041);
  g.B(wood,-.171,.286,.144,.127,.199,.171);
  hands.tilt=.34-.24*f+.023*wave;
}
export function planter({B,O,D}){
  B(wood,0,.09,.382,.683,.176,.294);
  B('#683c35',0,.177,.382,.632,.026,.256);
  for(let i=-2;i<=2;i++){
    const x=i*.13,h=.292+.034*Math.sin(i*8);
    D(teal,x,h-.069,.38,.017,.132,.017);
    O('#74ad5f',x-.025,h-.061,.37,.092,.029,.057,0,0,.67);
    for(let j=0;j<5;j++){
      O(i%2?brass:'#dd6688',x+.033*Math.sin(j*1.26),h+.032*Math.cos(j*1.26),.39,.057,.058,.043);
    }
    O(white,x,h,.411,.056,.056,.044);
  }
}
export function water(g,{p,t,wave,hands,left,right}){
  const f=pulse(cycle(t,12),2,10,1);
  const x=.119+.117*Math.sin(t),h=.456+.087*f;
  left(-.131,.326,.097);right(x+.026,h+.069,.161);
  hands.tilt=.355+.041*wave;hands.look=x-.113;
  g.joint(x,h,.158,f*.63);
  g.D(teal,0,0,0,.158,.167,.158);
  g.R(brass,0,.086,0,.13,.122,.107);
  g.rod(teal,[0,-.051,.038],[0,.036,.21],.037);
  g.joint(0,0,0);
  if(f>.1)for(let i=0;i<6;i++){
    const v=cycle(t*2+i/6,1);
    g.O(blue,x+.014*Math.sin(i),h-.095-.18*v,.35+.072*v,.025*f,.036*f,.021*f);
  }
}
const platform=.506;
function lookout(g){
  g.joint(0,platform,0);
  g.seat(red);
  g.B(wood,0,-.027,-.018,.546,.054,.654);
  g.joint(0,0,0);
  for(const s of [-1,1]){
    for(const z of [-.272,.236])g.D(white,s*.206,.107,z,.058,.78,.058);
    g.B(red,.25*s,.63,-.031,.04,.25,.034);
  }
  for(let i=0;i<3;i++){
    const x=.32+i*.103,y=platform-.134*(i+1);
    g.B(wood,x,y,0,.117,.045,.308);
    for(const side of [-1,1])g.B(white,x,(y-.14)/2,.11*side,.036,y+.14,.035);
  }
  g.R(red,0,.237,.282,.405,.405,.364);
  g.D(white,-.239,1.036,-.242,.022,1.143,.022);
  g.B(brass,-.116,1.555,-.242,.245,.132,.021);
}
function patrol(g,s){
  const f=pulse(cycle(s.t,24),2,16,2);
  if(f>0)scope(g,s,.146, f);
  else {
    s.hands.look=.42*Math.sin(s.t*.42);
    s.left(-.139,.317,.126);s.right(.139,.317,.126);
    g.B(ink,0,.341,.141,.226,.086,.143);
  }
}
function clean(g,{p,hands,right,left,t,wave}){
  const f=pulse(cycle(t,12),3,8,2);
  const x=.209-.361*f,y=.041+.402*f,z=.408-.242*f;
  hands.tilt=.47-.26*f+.024*wave;
  right(.161,.405+.121*f,.143);left(-.169,.422,.135);
  g.D(teal,-.177,.265,.14,.19,.221,.19);
  g.R(white,-.177,.389,.14,.161,.12,.084);
  g.rod(ink,hands.R,[x,y,z],.021);
  g.B(brass,x,y,z,.06,.054,.061);
  if(cycle(t,12)<6)g.D('#d6544b',x,y-.017,z,.063,.112,.063,.3,0,1.4);
}
function sand(g,p){
  const t=cycle(p.beat,80);
  for(let i=-1;i<=1;i++){
    const h=(i?.16:.294)*(.24+.76*pulse(t,6+(i+1)*12,76,6));
    const x=.172*i;
    g.D('#efb765',x,h/2,.294,.182,h,.182);
    for(const s of [-1,1])g.B('#fed489',x+s*.053,h,.294,.062,.056,.09);
  }
  const f=pulse(t,48,75,3);
  if(f>0){
    g.D(wood,0,.293+.127*f,.29,.016,.293*f,.016);
    g.B(red,.076,.297+.214*f,.29,.144,.087*f,.014,0,.26*Math.sin(t*3));
  }
  g.D(teal,-.314,.084,.17,.167,.17,.167);
  g.R(white,-.314,.169,.17,.153,.155,.091);
}
function dig(g,{p,t,hands,left,right,wave}){
  const h=.146+.109*wave;
  left(-.148,.245,.153);right(.161,.272+.062*wave,.147);
  hands.tilt=.36+.112*wave;
  g.rod(brass,hands.R,[.135,h,.238],.032);
  g.B(red,.135,h,.239,.082,.086,.022,-.45);
}
function haul(g,{hands,wave,t,right,left}){
  const h=.413+.05*wave;
  right(.196,h,.2);left(-.196,h,.2);hands.tilt=.25+.06*wave;
  g.B(wood,0,h,.245,.38,.161,.24);
  for(const i of [-1,0,1]){
    g.O('#8cb7bd',i*.106,h+.08,.249,.084,.071,.201);
    g.B(blue,i*.106,h+.09,.348,.079,.031,.064);
    g.O(ink,i*.106,h+.103,.185,.018,.015,.023);
  }
}
export const coastScenes={
  'housing-services-island':[
    {action:'post',angle:-.19,fixture:mailbox,perform:letters},
    {action:'water',fixture:planter,perform:water,period:80}
  ],
  'beach-island':[
    {action:'patrol',seat:true,chair:true,angle:0,period:240,fixture:lookout,perform:patrol,
      path:[[-3,1.7],[-1.56,1.7]],update:(p,a)=>{p.lift=platform*a.scale*(1-blend((p.x+3)/a.scale,.19,.63));}},
    {action:'cleanup',period:80,perform:clean,angle:-1.07,update:p=>{p.bend=.096*p.work;}}
  ]
};
export const coastStaff=[
  staff('beach-island','pupil',1.7,0,0,{action:'sand',perform:dig,fixture:sand,
    update:p=>{p.bend=.149+.02*Math.sin(p.time*2.7);}},1.09),
  staff('beach-island','reader',-2.45,-1.4,0,{
    action:'sea',seat:true,desk:[],perform({book},{t,hands,left,right}){
      const u=cycle(t,36),rest=pulse(u,13,32,2);
      book(.373,.241,Math.min(u,12));
      hands.tilt=.31-.39*rest;
      hands.look=.32*Math.sin(t*.51)*rest;
      left(-.143,.414,.176);right(.146,.414,.176);
    }
  }),
  staff('harbor-island','worker',-.1,.30,0,{action:'haul',perform:haul})
];
