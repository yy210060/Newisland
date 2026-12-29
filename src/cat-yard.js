import {benchX as seatX,benchZ as seatZ,seatTop} from './cat-lap.js';
// Local to the veranda. The northern path and the sea-facing side stay
// open. Only furniture needs a buffer for the walker's .145 body radius.

const boxX=1.765,boxZ=-.28;
const fenceX=-3.23;
const lamps=[[-3.17,-1.05],[1.76,1.48]];
const solids=[
  [seatX,seatZ,.695,.255],
  [boxX,boxZ,.183,.676],
  [fenceX,.285,.052,1.08],
  ...lamps.map(([x,z])=>[x,z,.101,.101])
];

export function yardBlocked(dx,dz){
  if(dx>=-.65&&dx<=1.35)return false;
  for(let i=0;i<solids.length;i++){
    const s=solids[i];
    const x=Math.max(0,Math.abs(dx-s[0])-s[2]);
    const z=Math.max(0,Math.abs(dz-s[1])-s[3]);
    if(x*x+z*z<.145*.145)return true;
  }
  return false;
}

export function buildCatYard({block,disc,oval,chunk,motif}){
  const teal='#24645e',ink='#214547',honey='#ce8850',oak='#985137',
    cream='#ffedc7',brass='#efb452',leaf='#44824e',mint='#89af58';
  // Split sandstone pavers, nearly flush with the turf. The route bends
  // around the shaded seat and continues past the playroom window.
  const stones=[
    [-.91,-2.87,.205],[-.98,-2.35,.214],[-1.04,-1.83,.193],
    [-1.52,-1.52,.214],[-2.07,-1.43,.232],[-2.55,-1.09,.202],
    [-2.75,-.55,.23],[-2.81,.035,.203],[-2.75,.625,.217],
    [-2.81,1.21,.21],[-2.75,1.78,.218],[-2.52,2.29,.197],
    [-2.05,2.57,.212],[-1.5,2.62,.18]
  ];
  for(const [i,[x,z,r]] of stones.entries()){
    disc(i%3===1?'#d9b997':i%3?'#d5cbb2':'#efdfbc',x,-.012,z,r,r+.032,.033,7+i%3);
  }

  // A small slatted seat and a striped cloth shade. The back posts do
  // double duty as supports, leaving the front edge free for circulation.
  const x=seatX,z=seatZ;
  for(const side of [-1,1]){
    const u=x+side*.613;
    block(teal,u,.697,z-.19,.071,1.434,.077);
    block(ink,u,.093,z+.166,.065,.226,.067);
    block(teal,u,.203,z,.102,.074,.47);
    block(honey,u,.349,z,.072,.048,.457);
    block(teal,u,.27,z+.155,.047,.164,.047);
    block(teal,u,1.315,z,.084,.073,.70);
    block(oak,u,1.185,z-.018,.061,.327,.055,-.73);
  }
  for(let j=0;j<3;j++){
    block(j===1?'#edaf6f':honey,x,seatTop-.026,z+.128*(j-1),1.164,.052,.119);
    block(honey,x,.355+.09*j,z-.155-.009*j,1.18,.076,.045,-.10);
  }
  block(ink,x,1.327,z-.195,1.42,.065,.09);
  // A little line of cedar pickets faces the western waterline.
  for(let j=0;j<6;j++){
    const v=-.742+j*.411;
    block(oak,fenceX,.135,v,.077,.31,.074);
    block(cream,fenceX,.298,v,.102,.04,.097);
  }
  for(const h of [.088,.223])block(honey,fenceX+.036,h,.285,.046,.055,2.08);

  // A low ceramic trough on the east side of the window, facing the sea.
  block('#b55942',boxX,.066,boxZ,.304,.182,1.286);
  block('#ed9866',boxX,.15,boxZ,.364,.055,1.348);
  block('#674331',boxX,.18,boxZ,.301,.017,1.286);
  for(const [u,h,v,r] of [[-.025,.49,-.437,.119],[.061,.612,-.035,.151],[-.057,.466,.431,.127]]){
    const cx=boxX+u,cz=boxZ+v;
    disc(leaf,cx,(h+.18)/2,cz,.014,.019,h-.18,6);
    for(const s of [-1,1])
      oval(s===1?mint:leaf,cx+s*.065,.28+s*.032,cz,.049,.099,.044,-s*.8,6);
    motif(cx,h,cz,r);
  }

  // Ivory-glazed path lights share the painted batch, never new point lights.
  for(const [cx,cz] of lamps){
    disc(ink,cx,.012,cz,.092,.108,.067,8);
    disc(teal,cx,.15,cz,.048,.065,.25,8);
    disc(brass,cx,.263,cz,.11,.083,.048,8);
    disc('#ffe3a2',cx,.352,cz,.10,.084,.152,8);
    disc(ink,cx,.455,cz,.041,.14,.077,8);
    disc(brass,cx,.511,cz,.023,.041,.047,8);
  }
  chunk('garden-yard');
  for(let j=-4;j<=4;j++){
    const c=j%2?cream:'#4ea08b';
    block(c,x+j*.164,1.393,z,.1636,.059,.733,.119);
    block(c,x+j*.164,1.306,z+.36,.1636,.092,.036);
  }
  // A climbing vine spills over just one side of the sunshade.
  for(let j=0;j<6;j++){
    const k=Math.min(j,3);
    oval(j%2?leaf:mint,x-.69+k*.095,1.43-Math.max(j-3,0)*.099,z+.385,
      .07,.105,.043,j%2?.67:-.52,6);
  }
  for(const u of [0,.16,.27])oval('#e47e67',x-.68+u,1.404+u*.19,z+.432,.046,.043,.036,0,6);

  return chunk('garden-shade');
}
