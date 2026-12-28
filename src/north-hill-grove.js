import {groundHeight,roadPosition} from './okinawa.js';

// The paths occupy the western shoulder. Plant the high canopy behind
// the lookout and step it down towards the open view across the runway.
const crowns=[
  [-8.52,-17.05,1.7],[-7.18,-17.56,2.59],[-5.98,-17.32,2.27],[-5.08,-18.19,2.01],
  [-3.73,-17.44,2.48],[-3.60,-15.93,2.58],[-3.18,-14.41,2.68],[-1.87,-15.85,2.3],
  [-1.72,-14.27,2.46],[-3.71,-13.07,1.95],[-1.07,-12.29,1.7],[-.45,-13.51,2.21],
  [-3.97,-11.63,1.54],[-14.43,-9.49,1.55],[-13.84,-8.68,1.33],[-14.88,-7.33,1.69]
];
const greens=[
  ['#24574d','#30734e','#478655','#699953'],
  ['#305944','#4d7846','#68944d','#8baa50'],
  ['#1e574c','#327767','#4b9066','#72a75c']
];

function broadleaf(k,x,z,h,i){
  const base=groundHeight(x,z);
  const tones=greens[(i+Math.floor(i/3))%3];
  const yaw=i*2.4;
  k.part('column',x,base+h*.24,z,.096*h,h*.68,.11*h,'#674f40',yaw,0,'timber');
  // A shaded skirt brings together the three overlapping, lit boughs.
  k.part('canopy',x,base+h*.57,z,h*.57,h*.38,h*.57,tones[0],yaw,0,'foliage');
  for(let j=0;j<3;j++){
    const a=yaw+j*2.16,r=h*(.158-.035*j);
    k.part('canopy',x+Math.cos(a)*r,base+h*(.65+j*.086),z+Math.sin(a)*r,
      h*(.45-j*.03),h*.35,h*.395,tones[j+1],a,.1*Math.sin(a),'foliage');
  }
}

function outcrop(k,x,z,w){
  // Follow the contour of the rendered slope. The darker block shows below
  // the weathered lip on the downslope side, with moss above the seam.
  const a=Math.atan2(groundHeight(x+.15,z)-groundHeight(x-.15,z),
    groundHeight(x,z+.15)-groundHeight(x,z-.15));
  const y=groundHeight(x,z),dx=Math.sin(a)*w,dz=Math.cos(a)*w;
  k.part('ridgeStone',x-dx*.09,y-.11*w,z-dz*.09,w,.64*w,.62*w,'#74695e',a,0,'stone');
  k.part('ridgeStone',x,y+.076*w,z,.93*w,.39*w,.56*w,'#a2917a',a+.06,0,'stone');
  k.part('canopy',x+dx*.096,y+.24*w,z+dz*.096,.61*w,.146*w,.35*w,'#798c49',a,0,'foliage');
}

function fern(k,x,z,s){
  const y=groundHeight(x,z);
  // Each narrow frond grows from a common heart, with an upright pair
  // behind a spreading fan. The kit applies yaw before pitch.
  for(const [yaw,pitch,len,leaf] of [
    [-1.23,-.52,.85,0],[-.78,-.62,.95,2],[-.38,-.21,.83,0],
    [.05,-.76,1,3],[.47,-.43,.82,1],[.97,-.62,.95,2],
    [2.73,1.02,.92,2],[3.51,1.27,.83,1]
  ]){
    const l=s*len,n=.4*l*Math.cos(yaw);
    k.part('canopy',x+.4*l*Math.sin(yaw),y+.025-n*Math.sin(pitch),z+n*Math.cos(pitch),
      .225*l,.115*l,l,['#346746','#4b8644','#77a946','#9ab94d'][leaf],yaw,pitch,'foliage');
  }
}

function shrub(k,x,z,s,flowers=false){
  const y=groundHeight(x,z);
  k.part('canopy',x,y+.11*s,z,.91*s,.67*s,.67*s,'#31634c',.31,0,'foliage');
  k.part('canopy',x+.21*s,y+.28*s,z,.67*s,.53*s,.62*s,'#548744',-.24,0,'foliage');
  k.part('canopy',x-.23*s,y+.34*s,z-.07*s,.54*s,.54*s,.49*s,'#709951',.14,0,'foliage');
  if(flowers)for(const [u,v,w] of [[-.31,.53,.062],[-.14,.47,.134],[.13,.47,.194],[.36,.38,.215]]){
    k.part('canopy',x+u*s,y+v*s,z+w*s,.16*s,.131*s,.156*s,u<0?'#ef5937':'#f17b32');
  }
}

// Okinawa rail, screened by ferns at the edge of the forest. Its white
// cheek, red bill, red legs and barred breast are visible on approach.
function rail(k,x,z){
  const y=groundHeight(x,z);
  for(const side of [-1,1]){
    const px=x+side*.082;
    const foot=groundHeight(px,z);
    k.part('column',px,(y+.27+foot)/2-.023,z,.029,y+.316-foot,.029,'#c84c32');
  }
  k.part('canopy',x,y+.285,z,.326,.318,.51,'#352f2c',-.62,.11);
  k.part('canopy',x+.058,y+.335,z-.035,.333,.258,.44,'#765538',-.62,.18);
  k.part('canopy',x-.133,y+.463,z+.18,.233,.225,.237,'#292b29');
  k.part('canopy',x-.093,y+.431,z+.252,.158,.046,.097,'#fff4dd',-.62);
  k.part('canopy',x-.133,y+.493,z+.278,.042,.041,.039,'#ea8e4a');
  k.part('canopy',x-.219,y+.457,z+.294,.092,.07,.212,'#e24a29',-.62,.12);
  for(let i=0;i<3;i++){
    k.part('canopy',x-.113,y+.216+.046*i,z+.151,.22,.019,.123,'#f7ebce',-.62);
  }
}

export function northHillGrove(k){
  // A tree must clear the roadside even when its outer bough sways.
  const road=Array.from({length:180},(_,i)=>roadPosition(i/180));
  crowns.forEach(([x,z,h],i)=>{
    if(road.every(p=>Math.hypot(x-p.x,z-p.z)>1.33+.4*h)) broadleaf(k,x,z,h,i);
  });
  for(const spot of [
    [-12.73,-9.69,1.26],[-11.91,-9.37,1.25],[-11.41,-8.99,.74],
    [-9.38,-9.65,1.6],[-8.08,-9.18,1.26],[-8.91,-8.64,1.04],
    [-6.37,-9.69,1.36],[-5.49,-9.21,1.04],[-4.65,-8.81,.77],
    [-3.75,-10.25,1.38],[-3.27,-9.39,.92],[-3.51,-14.91,1.4]
  ]) outcrop(k,...spot);
  for(const spot of [
    [-13.51,-9.81,.58],[-12.75,-8.91,.69],[-10.65,-9.57,.65],
    [-9.92,-8.85,.69],[-8.31,-8.45,.55],[-7.13,-9.41,.69],
    [-5.81,-8.65,.51],[-4.55,-9.7,.76],[-3.67,-11.14,.57],
    [-3.6,-13.95,.72],[-2.75,-16.95,.8],[-13.92,-7.23,.77]
  ]) fern(k,...spot);
  for(const spot of [
    [-14.08,-9.61,1.17],[-13.14,-9.13,.87,true],[-12.84,-8.15,.88],
    [-11.08,-9.74,.8],[-10.37,-9.22,.71,true],[-9.88,-9.72,1.09],
    [-8.34,-9.92,.79],[-7.55,-9.63,.61,true],[-6.84,-9.32,.73],
    [-5.97,-9.63,.98],[-5.21,-9.63,.94,true],[-4.56,-9.15,.71],
    [-3.67,-10.75,1.36],[-3.08,-11.37,1.1,true],[-3.92,-12.38,.9],
    [-3.68,-14.1,1.07],[-3.54,-16.8,1.26],[-7.9,-17.07,.96]
  ]) shrub(k,...spot);
  rail(k,-6.51,-8.61);
}
