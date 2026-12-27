import {cycle,pulse,blend} from './activity-clock.js';
import {white,ink,wood,teal,brass,red,blue,sheet,wheels} from './workshop.js';

// Position both partners in the same frame. Side aisles are measured on
// the ground mesh, with resident and service paths removed from the plan.
export function partners([x,z,yaw,sideA,sideB],draw,perform,options={}){
  return [-1,1].map((s,index)=>{
    const a=x+s*.43*Math.sin(yaw),b=z+s*.43*Math.cos(yaw);
    const side=index?sideB:sideA;
    return {
      action:'partner',index,period:120,offset:index?40:0,away:13,
      seat:options.seated?.includes(index),angle:yaw+index*Math.PI,
      path:[[a,b],[a+side*Math.cos(yaw),b-side*Math.sin(yaw)]],
      fixture:index?null:(g,p)=>draw(g,p,exchange(p)),
      update:p=>options.update?.(p,index,exchange(p)),
      perform:(g,s)=>perform(g,s,index,exchange(s.p)),
      ...options.jobs?.[index]
    };
  });
}
export function exchange(p){
  const t=p.still?19:cycle(p.beat,40);
  return {t,send:blend(t,14,20),take:pulse(t,17,28,2),show:pulse(t,11,23,2),reply:pulse(t,21,30,2)};
}
export function mapModel({B},height,z){
  B('#a7c689',0,height,z,.521,.019,.333);
  for(let i=-1;i<=1;i++){
    B(white,i*.165,height+.013,z,.018,.008,.325);
    B(white,0,height+.013,z+i*.087,.51,.007,.019);
  }
  B(blue,-.08,height+.017,z,.048,.009,.336,0,.28);
  for(const [x,d] of [[.067,.04],[-.20,-.06],[.207,-.037]]){
    B(red,x,height+.049,z+d,.068,.058,.046);
    B('#7d4540',x,height+.08,z+d,.075,.01,.05);
  }
}
function advocacy(g,p,{send,t}){
  const {B,D}=g;
  g.desk(.469,.72,.33,.336);
  for(const s of [-1,1])D(wood,s*.322,.60,.465,.025,1.20,.025);
  const tones=['#d45249','#ed8e41','#f0cc41','#539564','#508aca','#a46699'];
  tones.forEach((color,i)=>B(color,-.359+.144*i,1.206,.333,.15,.038,.616,-.10));
  for(let i=0;i<5;i++)B(i%2?white:teal,.223,.489+i*.014,.312,.147,.016,.214);
  // Once taken, lower the leaflet into the visitor's open tote.
  const file=blend(t,24,27),fresh=blend(t,28,31);
  if(t<28 || t>29){
    const x=.121-.31*file+.192*fresh;
    const y=.526+.105*Math.sin(send*Math.PI)-.218*file+.249*fresh;
    const z=t<28?.186+.288*send+.142*file:.316-.135*fresh;
    B(white,x,y,z,.155,.019,.203,-.19+file-fresh);
    tones.forEach((color,i)=>B(color,x-.057+i*.022,y+.014,z,.021,.011,.09,-.19+file-fresh));
  }
}
function stroller(g,{p,left,right,t,hands}){
  const {B,O,D,rod}=g;
  const turn=p.motion*p.phase;
  wheels(g,0,.38,.147,.135,turn,.068);
  B(teal,0,.24,.395,.311,.24,.331);
  O('#f3bd86',0,.384,.341,.145,.153,.145);
  O('#ffe9b0',0,.367,.469,.264,.099,.166);
  O('#528b95',0,.417,.544,.35,.243,.154);
  for(const s of [-1,1]){
    rod(ink,[s*.132,.077,.252],[s*.132,.49,.131]);
    rod(ink,[s*.132,.077,.51],[s*.132,.21,.239]);
  }
  B(wood,0,.49,.131,.31,.031,.034);
  left(-.12,.488,.13);right(.12,.488,.13);
  hands.tilt=.20+.13*Math.sin(t*1.7);
}
function handout(g,s,i,a){
  const {right,left,hands,wave,p}=s;
  if(i && p.action!=='partner')return stroller(g,s);
  if(!i){
    right(.12,.541+.078*a.show,.191+.119*a.show);
    left(-.146,.541,.207);
  }else{
    right(-.102+.29*blend(a.t,24,27),.539-.18*blend(a.t,24,27),.17+.135*a.take);
    left(-.13,.343,.086);
    g.B('#945d45',-.133,.242,.067,.186,.215,.079);
    g.R(wood,-.133,.347,.071,.133,.14,.106);
  }
  hands.tilt=.23+.083*wave;
}
function files(g,p,a){
  const {B}=g;g.desk(.365,.742,.33,.366);
  for(let i=0;i<4;i++)B(i%2?ink:'#bf7c51',-.235,.389+i*.029,.34,.174,.029,.218);
  const slide=1-pulse(a.t,15,30,3);
  sheet(g,.059,.396,.232+.215*slide,-.15*Math.sin(slide*Math.PI));
  B('#8c393d',.24,.411,.225,.055,.089,.064);
}
function signing(g,{right,left,hands,wave,t},i,a){
  if(i){
    left(.053,.434,.211+.107*a.show);
    right(.112,.416+.033*wave,.221);hands.look=.23*wave;
  }else{
    const x=.086+.045*Math.sin(t*6),z=.196+.1*a.show;
    right(x,.478+.032*wave,z);
    g.rod(ink,[x-.009,.418,z+.033],[x+.018,.581,z-.05]);
    left(-.092,.434,.209);
  }
  hands.tilt=.28+.065*wave;
}
function directions(g){
  g.desk(.378,.75,.332,.416);
  mapModel(g,.394,.331);
  for(let i=0;i<3;i++)g.B([teal,brass,red][i],.299,.423+i*.021,.275,.113,.02,.192);
}
function translate(g,{hands,left,right,wave},i,a){
  const f=i?a.reply:a.show;
  right(.054+.137*wave,.476,.179+.168*f);
  left(-.154,.431,.157);
  hands.tilt=.41-.21*f;hands.look=.15*wave;
  if(i){
    g.B('#c16c32',-.32,.207,-.026,.177,.356,.261);
    wheels(g,-.32,-.026,.061,.108,0,.032);
  }
}
function access(g,p,a){
  const {B,D}=g;
  for(const x of [-.202,.202]){
    D(ink,x,.111,.329,.026,.223,.026);
    B(teal,x,.219,.329,.031,.027,.34);
  }
  B('#afa693',0,.07,.332,.434,.045,.361,.244);
  const w=.105+.27*a.show;
  B(brass,-.191+w*.5,.139,.181,w,.014,.054);
  for(let i=1;i<10;i++)if(i*.035<w)B(ink,-.191+i*.035,.149,.181,.006,.009,.021);
  B(red,-.19,.174,.181,.061,.082,.061);
}
function mobility(g,p,left,right){
  const {B,R,D,rod}=g;
  B(teal,0,.171,-.161,.313,.045,.217);
  B(ink,0,.341,-.281,.31,.351,.049);
  for(const sign of [-1,1]){
    const x=.176*sign;
    B(ink,x,.326,-.132,.035,.028,.251);
    rod(ink,[x,.066,.054],[x,.291,-.21],.026);
    R(ink,x,.166,-.177,.333,.333,.292,0,Math.PI/2);
    R('#acc1cd',x*1.07,.166,-.177,.285,.285,.122,0,Math.PI/2);
    D(ink,x,.053,.06,.105,.036,.105,0,0,Math.PI/2);
    for(let i=0;i<6;i++){
      const a=p.spin+i*Math.PI/3;
      rod('#b5d1d3',[x,.166,-.177],[x,.166+.153*Math.cos(a),-.177+.153*Math.sin(a)],.009);
    }
  }
  if(p.rolling){
    for(const hand of [left,right])hand(hand===left?-.198:.198,.316+.018*Math.sin(p.spin),-.13+.088*Math.sin(p.spin));
  }
}
function measure(g,{left,right,hands,wave,p},i,a){
  hands.tilt=.37;
  if(!i){
    left(-.179,.192,.163);right(-.083+.27*a.show,.166,.166);
  }else{
    mobility(g,p,left,right);
    if(p.rolling)return;
    left(-.096,.406,.17);right(.111,.409+.02*wave,.168);
    g.B(ink,0,.41,.181,.219,.183,.031,-.73);
    g.B('#8ed7d2',0,.42,.168,.186,.151,.016,-.73);
  }
}
export const publicScenes={
  gender:partners([-.05,1.95,1.57,-1.26,-1.08],advocacy,handout,{jobs:[{}, {carry:true}]}),
  justice:partners([.3,4.15,1.57,1.62,1.62],files,signing,{seated:[0,1]}),
  migration:partners([-.3,1.75,1.57,-1.62,-1.62],directions,translate,{seated:[0,1]}),
  disability:partners([-2.45,.55,1.57,1.62,1.62],access,measure,{
    jobs:[{}, {carry:true}],
    update:(p,i)=>{
      if(!i)p.bend=.157*p.work*(p.action==='partner'?1:0);
      else {
        p.rolling=p.motion>0;
        p.spin=(p.z-.55)/.215;p.motion=0;p.sit=1;p.seatHeight=.19;
        p.action='partner';
      }
    }
  })
};
