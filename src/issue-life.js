import {partners,mapModel} from './shared-work.js';
import {blend,pulse} from './activity-clock.js';
import {white,teal,brass,blue,wood,red,ink,sheet} from './workshop.js';

// A drawing travels from the child's desk to the display rail. When the
// class changes, the finished sheet remains while a new one is started.
function picture(g,x,y,z,r,progress){
  const {B,O,joint}=g;
  joint(x,y,z,r,-r,0);
  B(white,0,0,0,.287,.011,.203);
  if(progress>.1)O(brass,.087,.009,.056,.051,.009,.051);
  if(progress>.36)B(teal,0,.009,-.061,.241,.006,.029);
  if(progress>.54)B(blue,-.027,.01,-.009,.089,.006,.084);
  if(progress>.81)B(red,-.029,.011,.027,.101,.008,.031);
  joint(0,0,0);
}
function exhibition(g,p,{t}){
  const {B,D}=g;
  g.desk(.304,.67,.364,.414);
  for(const s of [-1,1])D(wood,.31,.366,.353+s*.26,.021,.735,.021);
  B(teal,.315,.687,.35,.035,.28,.625);
  const lift=blend(t,20,23);
  picture(g,.286,.702,.50,-1.52,1);
  picture(g,.118+.168*lift,.321+.366*lift,.38-.17*lift,-1.52*lift,Math.min(1,t/16));
  if(t>24)picture(g,.118,.32,.382,0,0);
  for(let i=0;i<3;i++)B([red,teal,brass][i],-.136+i*.037,.329,.37,.021,.023,.142);
}
function art(g,{p,left,right,hands,wave,t},i,a){
  const lift=pulse(a.t,18,24,2);
  if(i){
    const x=-.131+.048*wave;
    right(x,.463+.27*lift,.229);
    g.rod(red,hands.R,[x-.032,.395+.27*lift,.273],.021);
    left(.017,.39,.215);
    hands.tilt=.4-.42*lift;
  }else{
    const raise=pulse(a.t,18,27,3);
    left(-.107,.378,.185);right(.103+.13*raise,.346+.371*raise,.32-.084*raise);
    hands.look=.2*wave;hands.tilt=.13+.083*wave;
  }
}
function interview({B,D,rod}){
  // Small field camera next to the unobstructed interview line.
  for(const x of [-.135,.135])rod(ink,[-.244+x,0,.18],[-.244,.528,.261]);
  rod(ink,[-.244,0,.376],[-.244,.528,.261]);
  B(ink,-.244,.582,.259,.18,.131,.154);
  D(teal,-.244,.588,.362,.102,.10,.102,Math.PI/2);
  D(blue,-.244,.588,.419,.079,.012,.079,Math.PI/2);
  B(red,-.19,.641,.344,.031,.023,.018);
  B(wood,0,.32,.513,.339,.037,.165);
  D(ink,0,.155,.51,.059,.31,.059);
}
function report(g,{left,right,hands,wave},i,a){
  if(i){
    left(-.16,.419+.175*a.show,.173);
    right(.252,.476+.104*wave*a.show,.193+.061*a.show);
    hands.look=.16*wave;hands.tilt=a.reply*.133;
  }else{
    const f=a.show;
    left(-.074,.392,.214);g.B(white,-.109,.387,.204,.124,.02,.134,-.12);
    right(.096,.537+.022*wave,.158+.13*f);
    const head=[.088,.671,.188+.282*f];
    g.rod(ink,hands.R,head,.025);g.O('#44465c',...head,.102,.104,.104);
    g.B(red,.088,.613,.179+.218*f,.064,.046,.04);
    hands.tilt=.42*a.reply;
  }
}
function machinery(g,p,{t}){
  const {B,D,rod,R}=g;
  g.desk(.389,.672,.348,.353);
  B(teal,.127,.481,.346,.24,.163,.181);
  D(ink,.127,.496,.423,.123,.095,.123,Math.PI/2);
  R(brass,.127,.496,.469,.149,.149,.151);
  const a=.7*Math.sin(t*3.4);
  rod(white,[.127,.496,.473],[.127+.075*Math.sin(a),.496+.075*Math.cos(a),.473],.024);
  sheet(g,-.139,.419,.287);
  g.mug(.275,.455,.218);
}
function repair(g,s,i,a){
  const {hands,left,right,wave,t}=s;
  if(!i){
    left(-.12,.479,.191);right(.112,.48+.104*a.show,.218+.084*wave);
    hands.tilt=.31;hands.look=-.13+.24*a.show;
  }else{
    const x=-.127-.089*Math.sin(a.t*3.4);
    right(x,.565,.186);left(-.223,.46,.243);
    g.rod('#878c89',[-.127,.496,.188],hands.R,.037);
    g.R(ink,-.127,.496,.188,.067,.067,.068);
    hands.tilt=.27+.085*wave;
  }
}
function survey(g,p,a){
  const {B,D,rod}=g;
  for(const [x,z] of [[-.23,.125],[.14,.136],[.016,.43]])rod(wood,[x,.012,z],[0,.533,.241],.023);
  D(ink,0,.538,.241,.168,.04,.168);
  const yaw=.55*Math.sin(a.t*.44);
  g.joint(0,.554,.241,0,yaw);
  B(brass,0,.064,0,.165,.128,.157);
  D(ink,0,.067,0,.084,.238,.084,Math.PI/2);
  D(blue,0,.067,.121,.061,.009,.061,Math.PI/2);
  g.joint(0,0,0);
}
function observe(g,{left,right,hands,wave},i,a){
  if(i){
    left(-.147,.464,.222);right(.117,.513+a.show*.071,.215);
    g.B('#a7bf7b',0,.48,.24,.285,.236,.026,-.61);
    g.B(white,.038,.482,.221,.017,.197,.018,-.62,.22,.4);
    hands.tilt=.31;
  }else{
    left(-.111,.554,.153);right(.106,.58,.194);
    hands.look=.52*Math.sin(a.t*.44);hands.tilt=.118;
  }
}
function planning(g,p,a){
  g.desk(.391,.747,.34,.392);
  const {B}=g;
  B('#8ab093',0,.41,.33,.474,.026,.277);
  B(white,0,.425,.321,.45,.009,.051);
  for(const s of [-1,1]){
    B(white,.116*s,.488,.338,.135,.145,.156);
    for(const j of [-1,1])B(teal,s*.116+j*.034,.491,.256,.027,.058,.018);
    B(red,.116*s,.57+(s===1?a.show*.132:0),.338,.152,.042,.172);
  }
}
function design(g,{left,right,hands,wave},i,a){
  if(!i){
    left(-.136,.496,.247);
    right(.122,.591+.132*a.show,.282);hands.tilt=.27;
  }else{
    right(.09,.483+.135*a.reply,.234);
    left(-.12,.423,.168);hands.tilt=.26+.068*wave;
  }
}
function lab(g,p,a){
  const {B,D}=g;
  g.desk(.391,.697,.352,.325);
  B('#407990',-.141,.032,.186,.259,.089,.208);
  B('#81d7d4',-.14,.079,.186,.226,.01,.183);
  B(teal,.189,.493,.35,.162,.215,.153);
  for(const s of [-1,1])D(white,.192+s*.042,.624,.348,.057,.123,.057);
  const v=pulse(a.t,5,32,2),x=-.118+.184*v,z=.155+.302*a.send;
  const y=.149+.414*v;
  if(a.t<31){
    D('#d0e9de',x,y,z,.074,.144,.074);
    D(blue,x,y-.015,z,.081,.083*blend(a.t,1,5)+.001,.081);
    D(teal,x,y+.081,z,.064,.017,.064);
  }
}
function sampling(g,{left,right,hands,wave},i,a){
  if(!i){
    const collect=pulse(a.t,5,24,2);
    left(-.118+.184*collect,.178+.41*collect,.146+.169*a.show);
    right(.183,.48,.191);hands.tilt=.29+.08*wave;
  }else{
    right(-.065,.439+.142*a.take,.184);
    left(-.145,.432,.143);
    if(a.take<.35)sheet(g,-.063,.431,.173);
    hands.tilt=.294;
  }
}
export const issueScenes={
  children:partners([1.15,5.2,1.57,-1.62,-1.62],exhibition,art,{seated:[1],
    update:(p,i)=>{if(i===0)p.bend=.125*p.work;}}),
  expression:partners([.10,2,1.57,1.62,1.62],interview,report),
  labor:partners([1.45,.75,1.57,1.62,1.08],machinery,repair),
  indigenous:partners([-.15,2.6,1.17,1.26,-1.26],survey,observe),
  housing:partners([.25,2.4,1.17,1.44,-1.62],planning,design),
  environment:partners([.1,2.75,1.57,1.62,1.62],lab,sampling,{
    update:(p,i,a)=>{if(!i)p.bend=.167*(1-pulse(a.t,5,30,2))*p.work;}
  })
};
