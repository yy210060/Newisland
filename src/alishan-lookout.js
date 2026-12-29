import {recordRail} from './rail-footprints.js';
import {sunriseDeck} from './mountains.js';
import {forestSwitch} from './forest-switch.js';
import {scenicLight} from './scenic-light.js';
import { addDistrictSigns } from './district-features.js';
import { random } from './terrain.js';

// The station and both landings share a datum with the track and flagger.
export const signalDeck = 7.795;
const timber='#794633', oak='#bc8149', moss='#2c574c', cream='#f6d595';
const box=(k,x,y,z,w,h,d,color,angle=0,tilt=0,mat='timber')=>k.part('box',x,y,z,w,h,d,color,angle,tilt,mat);
function support(k,at,x,y,z,w=.16){
  const base=at(x,z)-.15;
  if(base>=y)return;
  box(k,x,(base+y)/2,z,w,y-base,w,timber);
  const h=Math.min(.32,y-base);
  box(k,x,base+h/2,z,w*1.55,h,w*1.55,'#8a8173',0,0,'stone');
}
function litPost(k,x,y,z){
  box(k,x,y+.31,z,.083,.64,.083,moss);
  box(k,x,y+.651,z,.115,.061,.115,oak);
  k.lamp(x,y+.556,z,.096,.072,.096,'#ffda81');
}

// A recessed timber gallery behind the imported platform, with two end
// wings and a taller clock gable. Pile lengths follow the actual hillside.
function station(k,group,at,y){
  const x=-.19, z=11.54;
  for(let i=0;i<14;i++)box(k,x,y-.08,10.8+(i+.5)*.204,4.79,.16,.201,i%2?'#c59761':'#bc884e');
  for(const dx of [-2.24,-1.12,0,1.12,2.24]){
    box(k,x+dx,y-.246,12.23,.17,.18,2.86,timber);
    for(const pz of [11.02,12.18,13.45])support(k,at,x+dx,y-.31,pz,.21);
  }
  box(k,x,y-1.37,11.72,4.35,2.40,1.68,'#725541');
  box(k,x,y+.861,z,4.11,1.72,1.38,'#994f34');
  for(let i=0;i<12;i++)box(k,x,y+.072+.143*i,12.244,4.12,.119,.046,i%2?'#aa623e':'#ac663e');
  for(const sign of [-1,1]){
    for(const dx of [.82,1.54]){
      const ax=x+dx*sign;
      box(k,ax,y+.94,12.28,.687,.92,.069,timber);
      box(k,ax,y+.94,12.32,.58,.766,.024,'#73918c',0,0,'glass');
      k.lamp(ax,y+.94,12.341,.57,.746,.018,'#ffcb75');
      for(const offset of [-.10,.10])box(k,ax+offset,y+.94,12.358,.029,.77,.027,cream);
      box(k,ax,y+1.065,12.358,.594,.03,.03,cream);
      box(k,ax,y+.484,12.38,.716,.072,.19,oak);
    }
    const ax=x+sign*.208;
    box(k,ax,y+.698,12.31,.405,1.398,.089,moss);
    box(k,ax,y+.92,12.36,.32,.72,.022,'#a2b9aa',0,0,'glass');
    box(k,ax,y+.38,12.36,.315,.23,.028,oak);
    for(const off of [.74,1.98]){
      const p=x+sign*off;
      box(k,p,y+.817,13.10,.126,1.64,.136,timber);
      box(k,p,y+.106,13.10,.177,.21,.184,'#928572',0,0,'stone');
      box(k,p,y+1.51,13.10,.292,.19,.18,oak);
      k.lamp(p,y+1.34,13.212,.132,.226,.092,'#ffdd8a');
    }
  }
  box(k,x,y+1.64,13.10,4.68,.162,.16,timber);
  for(const offset of [-1.525,1.525,0]){
    const mid=x+offset,w=offset?1.56:1.96, zc=offset?11.95:12.13;
    const peak=offset?.72:1.01, top=y+1.72+peak, d=offset?2.94:3.12;
    k.part('roof',mid,y+1.72+peak/2,zc,w,peak,d,offset?'#36574f':'#224e45',0,0,'roof');
    box(k,mid,top+.002,zc,.105,.108,d+.079,'#598375',0,0,'metal');
    for(const sign of [-1,1]){
      box(k,mid+sign*(w*.48),y+1.76,zc,.096,.149,d+.014,moss);
      const slope=Math.atan2(peak*.838,w*.43), length=Math.hypot(peak*.838,w*.43);
      for(const end of [-1,1])
        box(k,mid+sign*w*.245,y+1.72+peak*.55,zc+end*(d*.5+.014),length+.082,.064,.061,cream,-sign*slope,Math.PI/2);
    }
  }
  const clock=y+2.086;
  for(const [r,dz,c] of [[.59,13.727,timber],[.506,13.774,cream]])
    k.part('cylinder',x,clock,dz,r,.068,r,c,0,Math.PI/2,'metal');
  box(k,x,clock+.092,13.814,.027,.19,.019,moss);
  box(k,x+.061,clock,13.816,.155,.032,.021,moss);
  box(k,x,y+1.59,13.693,1.32,.339,.13,timber);
  addDistrictSigns(group,[{x,y:y+1.59,z:13.761,width:1.24,height:.29,text:['阿里山車站'],color:timber}]);
  // Open the middle of the balcony to passengers entering from the platform.
  for(const s of [-1,1]){
    const p=x+s*1.414;
    for(const a of [-.68,0,.68])litPost(k,p+a,y,13.57);
    for(const h of [.247,.629])box(k,p,y+h,13.57,1.39,.062,.064,oak);
  }
}

function tree(k,at){
  const x=3.8,z=8.55,y=at(x,z),rng=random(529);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    const px=x+Math.sin(a)*.6,pz=z+Math.cos(a)*.6;
    const bottom=at(px,pz)-.19;
    k.part('column',px,(bottom+y+1.28)/2,pz,.37,y+1.28-bottom,.49,'#715040',a,-.37,'timber');
    k.part('ridgeStone',px+.57*Math.sin(a),at(px+.57*Math.sin(a),pz+.57*Math.cos(a))+.035,pz+.57*Math.cos(a),.68,.28,.63,'#7c8952',a,0,'stone');
  }
  for(let i=0;i<7;i++){
    const w=1.29-i*.135;
    k.part('column',x+i*.037,y+i*.92+.39,z,w,1.12,w*.934,i%2?'#80503a':'#714234',i*.3,-.04,'timber');
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2+.25;
      k.part('column',x+i*.037+Math.sin(a)*w*.466,y+i*.92+.42,z+Math.cos(a)*w*.45,w*.11,1.02,w*.106,'#945d3e',a,-.078,'timber');
    }
    if(i<2)continue;
    for(let j=0;j<3;j++){
      const a=i*2.55+j*2.09,l=2.29-i*.203;
      const px=x+i*.037+Math.sin(a)*l,pz=z+Math.cos(a)*l;
      const h=y+.68+i*.96+rng()*.36;
      const dx=px-x,dz=pz-z,dy=.55;
      box(k,(px+x)/2,h-dy/2,(pz+z)/2,Math.hypot(dx,dy,dz),.129,.134,timber,
        Math.atan2(Math.hypot(dy,dz),dx),Math.atan2(dy,-dz));
      for(const s of [-1,1])k.part('canopy',px+s*.273,h+s*.18,pz,l*1.34,.74,l*1.28,
        s<0?'#214e40':['#4b8054','#42724d','#63925f'][j],a,0,'foliage');
    }
  }
  k.part('pine',x+.22,y+7.19,z,1.55,2.13,1.55,'#467349',.2,0,'foliage');
  for(let i=0;i<3;i++)k.part('column',x+.04,y+1.29+i*.054,z,1.32,.044,1.22,cream,.1,0,'timber');
}

// Leave the western end of the platform open for the imported station stairs.
// The eastern flight reaches a landing beside the flagger, not through it.
export function forestLookout(k,group,at,clear,platform,trailKit,curve){
  const y=platform.position.y, end=signalDeck;
  station(k,group,at,y);
  const {light,build}=scenicLight('alishan-gallery-lights');
  for(const x of [-1.59,-.2,1.19])light(x,y+.011,12.93,.79,.71,.5);
  for(const x of [3.79,5.17])light(x,end+.011,11.34,.68,.89,.49);
  light(4.99,end+.011,12.75,.68,.408,.39);

  tree(k,at);
  clear(-.1,12.2,6.05,5.58);
  clear(3.8,8.55,4.86,4.35);
  clear(4.24,11.8,4.57,3.86);
  clear(0,17.39,9.8,2.3);
  const x0=2.205,x1=4.26,z=12.78,n=10;
  const run=(x1-x0)/n,rise=(end-y)/n;
  for(let i=0;i<n;i++){
    const x=x0+run*(i+.5),top=y+(i+1)*rise;
    box(k,x,top-.095,z,run,.19,.971,i%2?'#c28b59':'#b47a44');
    box(k,x-run*.386,top+.006,z,.029,.012,.854,cream);
    if(i%3===0){
      k.lamp(x-run*.505,top-.057,z,.013,.026,.56);
      light(x,top+.009,z,run*.49,.451,.48);
    }
  }
  const angle=Math.atan2(end-y,x1-x0);
  for(const dz of [-.447,.447]){
    recordRail(k,[x0,y+.647,z+dz],[x1,end+.647,z+dz],.063);
    for(let i=0;i<=n;i+=2){
      const x=x0+i*run,h=y+i*rise;
      litPost(k,x,h,z+dz);
      if(i%4===0)support(k,at,x,h-.146,z+dz,.118);
    }
    for(const h of [-.165,.268,.647])box(k,(x0+x1)*.5,(end+y)*.5+h,z+dz,Math.hypot(x1-x0,end-y),.072,h<0?.176:.063,
      h<0?timber:oak,angle,Math.PI/2);
  }
  // A named continuous soffit under the treads keeps the incline closed from below.
  const span=trailKit.ribbon([[x0,z],[x1,z]],.85,x=>y+(x-x0)*rise/run-.137,trailKit.trailSurface(timber));
  span.name='alishan-giant-tree-boardwalk';
  group.add(span,build());
  for(let i=0;i<15;i++){
    const start=i<10?3.05:x1,finish=5.83;
    box(k,(start+finish)/2,end-.078,10.3+(i+.5)*.198,finish-start,.156,.194,i%3?'#ba8050':'#c9925b');
  }
  for(const x of [3.18,4.6,5.71]){
    const zEnd=x<4?12.26:13.23;
    box(k,x,end-.236,(10.3+zEnd)/2,.168,.168,zEnd-10.30,timber);
    for(const z of [10.45,zEnd-.11])support(k,at,x,end-.292,z);
  }
  const rail=(a,b,c,d,count)=>{
    recordRail(k,[a,end+.646,b],[c,end+.646,d],.079);
    const dx=c-a,dz=d-b;
    for(let i=0;i<count;i++)litPost(k,a+dx*i/count,end,b+dz*i/count);
    for(const h of [.245,.44,.646])box(k,(a+c)*.5,end+h,(b+d)*.5,h>.5?.079:.034,h>.5?.065:.031,Math.hypot(dx,dz),
      h>.5?oak:moss,Math.atan2(dx,dz));
  };
  rail(4.26,13.216,5.77,13.216,2);
  rail(5.77,13.216,5.77,10.36,4);
  rail(5.77,10.36,3.1,10.36,4);
  rail(3.10,10.36,3.10,12.205,3);
  rail(3.1,12.205,4.24,12.205,2);
  box(k,5.47,end+.18,11.38,.29,.361,1.21,timber);
  for(let i=0;i<3;i++)box(k,5.34+.124*i,end+.38,11.38,.109,.065,1.39,oak);
  box(k,4.58,end+.451,10.366,.94,.33,.082,moss);
  addDistrictSigns(group,[{x:4.58,y:end+.451,z:10.411,width:.889,height:.291,text:['神木步道'],color:moss}]);
  if(curve)return forestSwitch(k,group,at,clear,curve);
}

export function ridgeDeck(k,at,clear,ground,stairs){
  const y=sunriseDeck(ground,at);
  for(let i=0;i<12;i++)box(k,-.3,y-.07,-12.57+(i+.5)*.16,3.1,.14,.156,i%2?'#b87f50':'#c49260');
  for(const x of [-1.74,-.29,1.14]){
    box(k,x,y-.211,-11.61,.14,.146,1.92,timber);
    for(const z of [-12.47,-10.74]){
      support(k,ground,x,y-.281,z);
      litPost(k,x,y,z);
    }
  }
  for (const z of [-12.47,-10.74]) recordRail(k,[-1.75,y+.65,z],[1.15,y+.65,z]);
  recordRail(k,[1.14,y+.65,-12.47],[1.14,y+.65,-10.74]);
  for(const h of [.21,.41,.65]){
    for(const z of [-12.47,-10.74])box(k,-.3,y+h,z,2.9,.059,.06,h>.6?oak:moss);
    box(k,1.14,y+h,-11.605,.06,.059,1.73,h>.6?oak:moss);
  }
  box(k,.73,y+.173,-11.6,.33,.346,1.11,timber);
  box(k,.73,y+.362,-11.6,.402,.054,1.32,oak);
  clear(-.30,-11.6,3.53,2.42);
  const foot=[-3.42,-11.61];
  const arrival=ground(...foot)+.09;
  const n=Math.max(7,Math.ceil(Math.abs(y-arrival)/.153));
  for(let i=0;i<n;i++){
    const x=foot[0]+1.57*(i+.5)/n,top=arrival+(y-arrival)*(i+1)/n;
    const h=Math.max(.188,top-ground(x,foot[1])+.15);
    box(k,x,top-h/2,foot[1],1.57/n,h,.94,i%2?'#b37b48':'#aa703a');
  }
  stairs(k,[[-4.5,-13.9],[-3.72,-12.92],foot],.86,ground);
  clear(-3.3,-12.52,3.36,3.97);
}
