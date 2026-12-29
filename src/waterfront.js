import {recordRail} from './rail-footprints.js';
import * as THREE from 'three';
import { islandTopOutline } from './terrain.js';

// Only quays with a clear view out to sea and two level entrances.
// Site angle is in sixteenths of a turn, matching the public promenade.
const sites = {
  soochow: [1,3.55,2.12,'#336267','#cd9261'],
  'care-island': [6,3.25,2.22,'#516e6d','#dea773'],
  'housing-services-island': [2,3.55,2.55,'#6f4941','#c98453'],
  environment: [0,2.65,2.10,'#34585c','#ac835c']
};
const plans = new WeakMap();
const deckFinish = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide});
export const deckLevel = 1.667;

export function boardwalk(g) {
  if (!sites[g.id]) return;
  if (plans.has(g)) return plans.get(g);
  const [turn,span,depth,rail,timber] = sites[g.id];
  const rim = islandTopOutline(g).map(p=>[p.x-g.x,p.z-g.z]);
  // Interpolate the actual clipped quay vertices, including the wrap at east.
  function at(t,off=0) {
    const f = ((turn/16+t*span/(g.radius*2*Math.PI)+1)%1)*rim.length;
    const i = Math.floor(f);
    const [x,z] = rim[i].map((v,j)=>THREE.MathUtils.lerp(v,rim[(i+1)%rim.length][j],f-i));
    const r = Math.hypot(x,z);
    return [x+off*x/r, z+off*z/r];
  }
  const extent = t=>depth + .48*Math.cos(Math.PI*t/2)**2;
  const plan = {at,extent,rail,timber};
  plans.set(g,plan);
  return plan;
}

export function deckApproaches(g,ring) {
  const deck=boardwalk(g);
  if (!deck || !ring.length) return [];
  return [-.58,.58].map(t=>{
    const end=deck.at(t), p=new THREE.Vector2(...end);
    let nearest, min=Infinity;
    for (let i=1;i<ring.length;i++) {
      const a=new THREE.Vector2(...ring[i-1]), d=new THREE.Vector2(...ring[i]).sub(a);
      a.addScaledVector(d,THREE.MathUtils.clamp(p.clone().sub(a).dot(d)/(d.lengthSq()||1),0,1));
      const distance=p.distanceToSquared(a);
      if(distance<min){min=distance; nearest=a.toArray();}
    }
    return [nearest,end];
  });
}

// Solid, continuous slab. Each plank runs across the deck, following the
// local curvature. Seams have their own narrow faces, not coplanar decals.
export function makeBoardwalk(g,k) {
  const deck=boardwalk(g);
  if(!deck)return;
  const {at,extent,rail,timber}=deck;
  const xyz=[], rgb=[], color=new THREE.Color(), y=deckLevel;
  const face=(a,b,c,d,paint)=>{
    color.set(paint);
    for(const point of [a,b,c,a,c,d]) {xyz.push(...point);rgb.push(color.r,color.g,color.b);}
  };
  const corner=(t,v,h)=>{
    const [x,z]=at(t,v?extent(t):-.19);
    return [x,h,z];
  };
  function strip(a,b,paint) {
    const [A,B,C,D]=[corner(a,0,y),corner(b,0,y),corner(b,1,y),corner(a,1,y)];
    face(A,B,C,D,paint);
    for (const side of [0,1]) face(corner(a,side,y),corner(b,side,y),corner(b,side,y-.21),corner(a,side,y-.21),'#654436');
  }
  const palette=[timber,new THREE.Color(timber).multiplyScalar(.87),new THREE.Color(timber).multiplyScalar(1.08)];
  for(let i=0;i<36;i++){
    const a=i/18-1,b=(i+1)/18-1;
    strip(a,b-.0025,palette[(i*7+Math.floor(i/3))%3]);
    strip(b-.0025,b,'#83583b');
  }
  const beam=(a,b,h,thick,wide,paint)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1];
    k.part('box',(a[0]+b[0])/2,h,(a[1]+b[1])/2,Math.hypot(dx,dz)+.012,thick,wide,paint,-Math.atan2(dz,dx),0,'metal');
  };
  const guard=(a,b,thick,wide)=>{
    recordRail(k,[a[0],y+.63,a[1]],[b[0],y+.63,b[1]],wide);
    beam(a,b,y+.63,thick,wide,timber);
  };
  for (const side of [-1,1]) {
    face(corner(side,0,y),corner(side,1,y),corner(side,1,y-.21),corner(side,0,y-.21),'#784e33');
    const start=at(side,0),end=at(side,extent(side)-.085);
    guard(start,end,.073,.086);
    for(const h of [.24,.41]) beam(start,end,y+h,.033,.035,rail);
    for (const d of [0,.48]) {
      const [x,z]=at(side,d*extent(side));
      k.part('box',x,y+.31,z,.085,.63,.085,rail,0,0,'metal');
    }
  }
  let previous;
  for(let i=0;i<=12;i++){
    const t=i/6-1,p=at(t,extent(t)-.08),[x,z]=p;
    if(i%2===0){
      k.part('column',x,.59,z,.245,1.98,.245,'#544537',0,0,'timber');
      for (const h of [.64,1.17]) k.part('column',x,h,z,.29,.1,.29,rail,0,0,'metal');
    }
    k.part('box',x,y+.32,z,.085,.65,.085,rail,0,0,'metal');
    if(i%3===0) {
      k.part('box',x,y+.68,z,.146,.13,.146,'#d4ba8d');
      k.lamp(x,y+.68,z,.15,.088,.15,'#ffe6ac');
      k.part('box',x,y+.76,z,.18,.046,.18,rail,0,0,'metal');
    }
    if(previous) {
      for(const h of [.24,.41]) beam(previous,p,y+h,.031,.031,rail);
      guard(previous,p,.072,.09);
      beam(previous,p,y-.16,.15,.23,rail);
    }
    previous=p;
  }
  // Shore-side seating faces the water, leaving both ends and a clear aisle.
  const a=at(-.21,.21),b=at(.21,.21);
  for(const f of [.12,.88]){
    const foot=a.map((v,j)=>v+f*(b[j]-v));
    k.part('box',foot[0],y+.15,foot[1],.15,.30,.15,rail);
  }
  for (const [off,h] of [[.08,.30],[.23,.30],[.38,.30],[.015,.48],[.015,.60]])
    beam(at(-.21,off),at(.21,off),y+h,.082,.134,'#885031');
  const reading = g.id==='housing-services-island';
  for(const t of [-.19,.19]) {
    const [x,z]=at(t,.03);
    k.part('box',x, y+(reading?1.18:.39), z,.08, reading?2.08:.49,.08,rail,0,0,'metal');
  }
  // Give each lookout a different use. Keep fixtures on the seaward
  // edge, clear of the two access spurs and of the through aisle.
  const [cx,cz]=at(0,extent(0)-.35);
  const angle=Math.atan2(cx,cz), cs=Math.cos(angle), sn=Math.sin(angle);
  const detail=(shape,u,up,v,w,h,d,paint,tilt=0)=>
    k.part(shape,cx+u*cs+v*sn,y+up,cz-u*sn+v*cs,w,h,d,paint,angle,tilt);
  if(g.id==='environment'){
    detail('column',0,.46,0,.125,.92,.125,rail);
    detail('column',0,.077,0,.35,.15,.35,'#736245');
    for(const side of [-1,1]){
      detail('column',side*.09,.97,0,.16,.48,.16,'#547772',Math.PI/2-.16);
      detail('column',side*.09,1.013,.245,.13,.024,.13,'#b3d7da',Math.PI/2-.16);
      detail('column',side*.09,.927,-.25,.105,.11,.105,'#243d49',Math.PI/2-.16);
    }
  } else if(g.id==='soochow') {
    detail('box',0,.45,0,.10,.90,.10,rail);
    detail('box',0,.94,0,.92,.059,.42,'#78492f',-.29);
    for(const side of [-1,1]) {
      detail('box',side*.205,.977,0,.39,.03,.35,'#fff3cb',-.29);
      for(let j=-1;j<=1;j++) detail('box',side*.205,.997+j*.019,j*.065,.24,.006,.015,rail,-.29);
    }
  } else if (g.id==='care-island') {
    detail('box',0,.19,0,1.18,.38,.38,rail);
    detail('box',0,.38,0,1.22,.07,.40,'#c8ae8c');
    for(let i=-3;i<=3;i++) {
      detail('canopy',i*.155,.49,0,.23,.23,.30,'#729464');
      detail('sphere',i*.155,.60,.025,.12,.11,.12,i%2?'#f49871':'#ffdc79');
    }
  } else {
    for (const side of [-1,1]) detail('box',side*.54,.39,0,.08,.78,.15,rail);
    for (const j of [-1,0,1]) detail('box',0,.81,j*.135,1.62,.075,.125,'#985730');
    for(const j of [-1,1]){
      detail('column',j*.51,.97,.06,.137,.23,.137,j>0?'#588487':'#b7603c');
      detail('column',j*.51,1.085,.06,.15,.035,.15,'#f9e5be');
    }
  }
  const geom=new THREE.BufferGeometry();
  geom.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
  geom.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geom.computeVertexNormals();
  const mesh=new THREE.Mesh(geom,deckFinish);
  if (reading) {
    // The two existing backrest posts carry a clear roof. Leave the view,
    // the aisle and both approaches open, even at full umbrella height.
    const roofY=y+2.25;
    const [x,z]=at(0,.41), angle=Math.atan2(b[1]-a[1],a[0]-b[0]);
    const atRoof=(u,v)=>[x+u*Math.cos(angle)+v*Math.sin(angle),z-u*Math.sin(angle)+v*Math.cos(angle)];
    for (const side of [-1,1]) {
      beam(atRoof(-1.04,side*.62),atRoof(1.04,side*.62),roofY,.063,.052,rail);
      beam(atRoof(side*.69,-.62),atRoof(side*.69,.62),roofY-.018,.075,.081,timber);
    }
    const roof=new THREE.Mesh(new THREE.BoxGeometry(2.08,.034,1.23),
      new THREE.MeshStandardMaterial({color:'#9cdcd7',transparent:true,opacity:.28,roughness:.21,depthWrite:false}));
    roof.name='海堤閱讀雨棚';
    roof.position.set(x,roofY,z);
    roof.rotation.y=angle;
    mesh.add(roof);
  }
  mesh.name='waterfront-'+g.id;
  mesh.receiveShadow=true;
  return mesh;
}
