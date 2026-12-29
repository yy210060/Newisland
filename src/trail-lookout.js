import {recordRail} from './rail-footprints.js';
// Trail coordinate Z is measured from the center of the original site. Keep
// the stairs inside the plot so the coast path retains its full width.
const street=1.70, deck=1.99, front=1.25, landing=5/12;
export function trailWalk(progress) {
  const distance=Math.min(progress,1-progress)*2;
  const travel=Math.min(1,distance/.73);
  const z=front+.25-travel*1.71;
  const y=street+(deck-street)*Math.max(0,Math.min(1,(front-z)/(front-landing)));
  return [y,z];
}

export function trailShelter(k,place) {
  const [x,z]=place.local;
  const jade='#285957', oak='#cd935d', copper='#97563a', brass='#d8a853';
  const box=(u,y,v,w,h,d,c,pitch=0,mat='timber')=>k.part('box',x+u,y,z+v,w,h,d,c,0,pitch,mat);
  const glow=(u,y,v,w,h,d)=>k.lamp(x+u,y,z+v,w,h,d,'#ffda95');
  // Recess the front steps and west ramp into the boardwalk.
  const strips=15;
  for(let i=0;i<strips;i++){
    const v=-1.25+(i+.5)*2.5/strips;
    const wood=i%2?'#c18b57':'#d6a66b';
    if(i<10)box(.34,deck-.091,v,2.42,.182,2.5/strips-.003,wood);
    else for(const [start,end] of [[-.87,-.46],[.46,1.55]])
      box((start+end)/2,deck-.091,v,end-start,.182,2.5/strips-.003,wood);
    if(i<5)box(-1.21,deck-.091,v,.68,.182,2.5/strips-.003,wood);
  }
  const depth=(front-landing)/5;
  for(let i=0;i<5;i++){
    const top=deck-(deck-street)*(i+.5)/5;
    const v=landing+(i+.5)*depth;
    box(0,top-.09,v,.916,.18,depth,i%2?oak:'#c0824a');
    box(0,top+.005,v+.058,.89,.01,.018,brass,0,'metal');
    if(i%2===0)glow(0,top-.019,v+.078,.54,.019,.012);
  }
  for(const [a,b] of [[-.87,-.46],[.46,1.55]])box((a+b)/2,1.749,1.159,b-a,.285,.164,copper);
  const pitch=Math.atan2(deck-street,1.666);
  box(-1.21,(deck+street)/2-.05,.414,.68,.102,Math.hypot(1.666,deck-street),'#b4976c',pitch);
  for(const u of [-1.511,-.91]){
    box(u,2.29,.41,.045,.051,1.66,jade,pitch);
    recordRail(k,[x+u,2.435,z-.41],[x+u,2.145,z+1.23],.045);
    for(let j=0;j<4;j++)box(u,2.188-j*.098,-.38+j*.524,.047,.546,.049,jade);
  }
  // The roof curls up at the seaward edge. Narrow copper ribs follow
  // the same arc as the turquoise panels and continue under the eaves.
  const height=t=>3.55+.45*(1-t)**2+.19*t*t;
  for(let i=0;i<13;i++){
    const t=i/13,next=(i+1)/13,a=height(t),b=height(next);
    const v=-1.451+(i+.5)*.151, y=(a+b)/2, rise=Math.atan2(a-b,.151);
    const d=Math.hypot(.151,a-b)+.004;
    box(0,y,v,3.39,.074,d,i%2?'#3d8781':'#35736e',rise,'roof');
    for(const u of [-1.68,1.68])box(u,y,v,.095,.147,d+.006,brass,rise,'metal');
    for(const u of [-1.37,-.71,0,.71,1.37])box(u,y-.102,v,.063,.096,d,copper,rise);
  }
  for(const v of [-1.09,.29]){
    box(0,3.488,v,3.11,.13,.165,copper);
    box(0,3.55,v,3.19,.045,.176,oak);
    for(const u of [v>0?-.853:-1.37,1.37]){
      const h=height((v+1.451)/1.963)-.08;
      box(u,(1.60+h)/2,v,.108,h-1.60,.122,copper);
      box(u,1.94,v,.172,.32,.182,jade);
      box(u,3.358,v,.248,.164,.17,oak);
      glow(u,3.26,v+.087,.093,.165,.046);
    }
  }
  for(let i=0;i<9;i++)box(-.81+.197*i,2.61,-1.155,.064,1.32,.081,oak);
  for(const u of [-.58,.54])box(u,2.117,-.827,.102,.291,.31,copper);
  for(let i=0;i<3;i++)box(0,2.276,-.969+.115*i,1.63,.077,.102,oak);
  for(const v of [-1.16,.022,1.18])box(1.497,2.18,v,.065,.93,.081,jade);
  recordRail(k,[x+1.49,2.59,z-1.19],[x+1.49,2.59,z+1.19]);
  recordRail(k,[x+.52,2.59,z+1.18],[x+1.49,2.59,z+1.18]);
  for(const h of [2.21,2.43,2.59]){
    box(1.49,h,0,.061,.047,2.38,jade);
    box(1.005,h,1.18,.97,.048,.06,h>2.5?oak:jade);
  }
  box(.51,2.23,1.18,.063,.796,.071,jade);
  // Brass spotting scope on the east shoulder, clear of the walking line.
  for(const [y,w,h,c] of [[2.042,.30,.109,copper],[2.378,.108,.611,jade],[2.696,.195,.124,brass]])
    k.part('column',x+.991,y,z+.85,w,h,w,c,0,0,'metal');
  for(const [v,r,len,c] of [[.823,.178,.463,brass],[1.041,.213,.113,jade],[1.108,.169,.028,'#7bc6c2'],[.561,.112,.104,jade]])
    k.part('cylinder',x+.991,2.833-(v-.8)*.12,z+v,r,len,r,c,0,Math.PI/2+.12,'metal');
  glow(0,3.406,.295,1.673,.04,.133);
}
