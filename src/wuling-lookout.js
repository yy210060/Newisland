import {recordRail} from './rail-footprints.js';
import {scenicLight} from './scenic-light.js';
import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { random } from './terrain.js';
import { wulingTerrace } from './mountains.js';
import { addDistrictSigns } from './district-features.js';

const deck=wulingTerrace.height+.12, high=10.22;
const slate='#4b5857', granite='#898e83', pine='#224e49', copper='#c18847', wood='#af7548';
const angle=1.17, cos=Math.cos(angle),sin=Math.sin(angle);
const ridge=(u,v)=>[5.63+cos*u+sin*v,4.30-sin*u+cos*v];
const box=(k,x,y,z,w,h,d,col,yaw=0,surface='stone')=>k.part('box',x,y,z,w,h,d,col,yaw,0,surface);
const timber=(k,x,y,z,w,h,d,col=wood,yaw=0)=>box(k,x,y,z,w,h,d,col,yaw,'timber');

// Sweep all brass trim, rope rails and road reflectors into one surface.
function detailing(){
  const vertices=[],colors=[],color=new Color();
  function quad(a,b,c,d,paint) {
    color.set(paint);
    for(const point of [a,b,c,a,c,d]) {
      vertices.push(...point);
      colors.push(color.r,color.g,color.b);
    }
  }
  function bar(start,end,w,paint){
    const a=new Vector3(...start),b=new Vector3(...end),dir=b.clone().sub(a).normalize();
    const h=new Vector3(-dir.z,0,dir.x).normalize().multiplyScalar(w/2);
    const v=dir.clone().cross(h);
    const ring=p=>[-1,1].flatMap(s=>[s,-s].map(t=>p.clone().addScaledVector(h,s).addScaledVector(v,t).toArray()));
    const m=ring(a),n=ring(b);
    for(let i=0;i<4;i++)quad(m[i],m[(i+1)%4],n[(i+1)%4],n[i],paint);
  }
  function finish(){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const mesh=new Mesh(geometry,new MeshStandardMaterial({side:DoubleSide,roughness:.74,vertexColors:true}));
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.name='wuling-ridge-trim';
    return mesh;
  }
  return {bar,quad,finish};
}

function balustrade(k,detail,points){
  for(let i=0;i<points.length;i++){
    const [x,y,z]=points[i];
    box(k,x,y+.283,z,.076,.63,.076,pine,0,'metal');
    box(k,x,y+.078,z,.134,.156,.134,granite);
    box(k,x,y+.52,z,.093,.081,.093,copper,0,'metal');
    if(i%2===0)k.lamp(x,y+.518,z,.098,.054,.098,'#ffd591');
    if(i===0)continue;
    const [a,b,c]=points[i-1];
    recordRail(k,points[i-1],points[i],.078,.61);
    for(const h of [.216,.367,.61]){
      detail.bar([a,b+h,c],[x,y+h,z],h>.5?.078:.019,h>.5?wood:slate);
    }
  }
}

function roadEdge(k,group,detail,clear,island,wulingRoad){
  const { road,center,height }=wulingRoad(island);
  group.add(road);
  for(const [i,[x,z]] of center.entries())if(i%9===0)clear(x,z,2.86,2.85);

  // Copy the actual eastern shoulder vertices into the approach. The old
  // approach began over the middle of the road at the same height.
  const pos=road.geometry.attributes.position;
  const cols=pos.count/center.length;
  const points=[],index=[],uv=[];
  for(let i=0;i<center.length;i++){
    const p=i*cols,z=pos.getZ(p);
    if(z<3.28||z>5)continue;
    const j=points.length/3;
    points.push(pos.getX(p),pos.getY(p),z,.12,deck,z);
    uv.push(0,z/2,.56,z/2);
    if(j)index.push(j-2,j,j-1,j-1,j,j+1);
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(points,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  const ramp=new Mesh(geo,road.material.clone());
  ramp.material.vertexColors=false;
  ramp.material.color.set('#c4b69c');
  ramp.receiveShadow=true;
  ramp.name='wuling-platform-approach';
  group.add(ramp);
  const last=points.length-6;
  for(const j of [0,last]){
    const [x,y,z,a,b,c]=points.slice(j,j+6);
    detail.quad([x,y,z],[a,b,c],[a,b-.41,c],[x,y-.41,z],slate);
  }

  // Snow poles and a continuous low barrier on the outside of each bend.
  for(const side of [0,cols-1]){
    let prev;
    for(let i=0;i<center.length;i+=7){
      const p=i*cols+side;
      const x=pos.getX(p),z=pos.getZ(p),y=height(x,z)+.145;
      if(!side&&z>-.4&&z<7.63){prev=null;continue;}
      box(k,x,y+.165,z,.083,.44,.083,slate,0,'metal');
      if(prev)detail.bar(prev,[x,y+.31,z],.081,'#c3bda7');
      prev=[x,y+.31,z];
      if(i%28===0){
        box(k,x,y+.52,z,.059,.34,.059,'#cc633f',0,'metal');
        k.lamp(x,y+.67,z,.072,.071,.072,'#ffcc7d');
      }
    }
  }
  return height;
}

function lowerTerrace(k,detail,group,at){
  const x0=.12,x1=3.63,z0=1.24,z1=6.84,span=x1-x0;
  // Slate flags on a recessed stone plinth, with a timber cantilever over
  // the south slope. The hiker's path stays at y=8.37 throughout.
  // Leave room for the road where its bend clips the northwest corner.
  box(k,(x0+x1)/2,deck-.238,4.39,span,.31,z1-z0-.70,slate);
  box(k,x0+span*.7,deck-.238,z0+.35,span*.60,.31,.70,slate);
  const shades=['#bdaf93','#c8bda3','#c1b499','#b8ac96'];
  for(let j=0;j<8;j++)for(let i=0;i<5;i++){
    if(j===0&&i<2)continue;
    box(k,x0+span*(i+.5)/5,deck-.045,z0+(j+.5)*.70,span/5-.012,.09,.69,shades[(i+j*3)%4]);
  }
  const rim=[];
  for(let i=0;i<=12;i++){
    const t=Math.PI*i/12;
    const x=1.71+1.58*Math.cos(t),z=z1+1.39*Math.sin(t);
    rim.push([x,deck,z]);
    if(!i)continue;
    const [a,,b]=rim[i-1];
    detail.quad([1.71,deck,z1],[a,deck,b],[x,deck,z],[1.71,deck,z1],i%2?'#c3915d':'#c99868');
    detail.quad([a,deck,b],[x,deck,z],[x,deck-.22,z],[a,deck-.22,b],wood);
    if(i%3===0){
      const base=at(x,z)-.17;
      timber(k,x,(base+deck-.09)/2,z,.131,deck-.09-base,.131,'#644739');
    }
  }
  balustrade(k,detail,[[.18,deck,5.13],[.18,deck,5.93],...rim.filter((_,i)=>i%2===0).reverse(),[3.33,deck,5.93],[3.33,deck,5.15]]);
  balustrade(k,detail,[[.18,deck,3.12],[.18,deck,2.02]]);

  // A stacked slate summit marker with a brass face frame and twin downlights.
  const mx=1.30,mz=2.37;
  for(const [i,w,h,c] of [[0,1.74,.17,slate],[.17,1.54,.13,granite],[.30,1.40,1.19,slate],[1.49,1.57,.097,copper],[1.587,1.68,.126,slate]]){
    box(k,mx,deck+i+h/2,mz,w,h,.59,c);
  }
  box(k,mx,deck+.92,mz+.31,1.28,.902,.04,copper);
  addDistrictSigns(group,[{x:mx,y:deck+.92,z:mz+.336,width:1.26,height:.914,text:['武嶺','3275 m'],color:'#284845'}]);
  for(const s of [-1,1]){
    k.lamp(mx+s*.49,deck+1.453,mz+.326,.22,.041,.06,'#ffe6ac');
    for(let j=0;j<3;j++)k.part('ridgeStone',mx+s*(.93-.07*j),deck+.102+j*.16,mz,.49,.265,.49,'#74796f',j*.58,0,'stone');
  }
  for(const x of [.63,2.77]){
    for(const dz of [-.345,.345])box(k,x,deck+.15,5.92+dz,.32,.30,.156,slate);
    for(let i=0;i<3;i++)timber(k,x-.151+i*.151,deck+.337,5.92,.14,.09,1.21,i===1?'#c3824a':wood);
  }
  // The engraved contour lines recall the saddle between two peaks.
  const map=[[.67,4.28],[1.04,3.87],[1.31,4.12],[1.74,3.66],[2.06,4.28]];
  for(let i=1;i<map.length;i++)for(const dz of [0,.14]){
    const [a,b]=map[i-1],[x,z]=map[i];
    detail.bar([a,deck+.012,b+dz],[x,deck+.012,z+dz],.032,dz?copper:pine);
  }
}

function summit(k,group,at,detail,loveSign){
  function block(u,v,y,w,h,d,paint,finish='stone'){
    const [x,z]=ridge(u,v);
    box(k,x,y,z,w,h,d,paint,angle,finish);
  }
  // The original sign faces the islands to the east. A stepped masonry
  // foundation follows the slope under it, instead of a single square pad.
  loveSign(k,group,5.63,high+.68,4.30);
  for(let i=0;i<11;i++){
    const u=-3+i*.6,[x,z]=ridge(u,-.32);
    const base=at(x,z)-.42;
    block(u,0,(high+base)/2,.6,high-base,1.19,i%2?'#787c70':'#83857a');
  }
  block(0,0,high+.046,6.68,.092,1.26,granite);
  block(0,.563,high+.526,6.51,.08,.056,copper,'metal');
  for(let i=0;i<7;i++){
    const [x,z]=ridge(-2.84+i*.95,.57);
    k.lamp(x,high+.19,z,.62,.052,.066,'#ffcb78',angle);
  }
  for(let i=0;i<19;i++)block(-1.0+(i+.5)*.22,-1.154,high-.059,.214,.118,1.12,i%3===0?'#bf8b5f':wood,'timber');
  const rail=[];
  for(const u of [-.95,-.18,.59,1.36,1.62]){
    const [x,z]=ridge(u,-1.659);
    rail.push([x,high,z]);
  }
  const [a0,b0]=ridge(-.95,-.64);
  balustrade(k,detail,[[a0,high,b0],...rail]);
  for(const u of [-.92,1.10,3.06]){
    const [x,z]=ridge(u,-1.54),base=at(x,z)-.13;
    timber(k,x,(base+high-.115)/2,z,.18,high-.115-base,.18,'#724d37',angle);
    block(u,-1.155,high-.21,.185,.19,1.13,slate);
  }
  const northRail=[[2.68,-1.659],[3.14,-1.659],[3.14,-.64]];
  balustrade(k,detail,northRail.map(([u,v])=>{
    const [x,z]=ridge(u,v);
    return [x,high,z];
  }));

  const left=2.83,right=4.63,steps=12,z=1.777;
  const dx=(right-left)/steps,dy=(high-deck)/steps;
  for(let i=0;i<steps;i++){
    const x=left+dx*(i+.5),y=deck+dy*(i+1);
    timber(k,x,y-.094,z,dx,.188,.89,i%2?wood:'#bc8858');
    if(i%3===0)k.lamp(x-.076,y-.08,z,.012,.031,.58,'#ffd28a');
  }
  for(const s of [-1,1]){
    const p=z+s*.406;
    detail.bar([left,deck-.032,p],[right,high-.032,p],.127,slate);
    detail.bar([left,deck+.604,p],[right,high+.604,p],.060,pine);
    for(let i=0;i<=steps;i+=4)box(k,left+i*dx,deck+i*dy+.263,p,.056,.694,.056,pine);
  }
  // Cut the landing along the oblique western edge of the upper walkway.
  const end=z=>5.63+((4.3-z)*cos-1.714)/sin;
  const a=z-.445,b=z+.445;
  detail.quad([right,high,a],[right,high,b],[end(b),high,b],[end(a),high,a],wood);
  for(const side of [a,b]){
    detail.quad([right,high,side],[end(side),high,side],[end(side),high-.12,side],[right,high-.12,side],wood);
    detail.bar([right,high+.604,side],[end(side),high+.604,side],.06,pine);
  }
  for(const s of [-1,1]){
    const x=right-.048,p=z+s*.389,base=at(x,p)-.11;
    timber(k,x,(high+base-.128)/2,p,.125,high-base-.128,.125,'#724d37');
    detail.bar([x,high-1.11,p],[x-.52,high-.67,p],.071,slate);
  }
}

// Dark-sky lighting: only the walking surfaces catch the low, shaded lamps.
function evening(){
  const {light:pool,build}=scenicLight('wuling-shielded-lights','#ffb666');
  pool(1.32,deck+.009,2.87,1.10,.71,.49);
  for(const x of [.64,2.77])pool(x,deck+.39,5.92,.22,.58,.34);
  for(let i=1;i<6;i++){
    const a=i*Math.PI/6;
    pool(1.71+1.29*Math.cos(a),deck+.01,6.84+1.14*Math.sin(a),.292,.236,.41);
  }
  for(let i=3;i<12;i+=3)pool(2.83+(i-.5)*.15,deck+(high-deck)*i/12+.01,1.777,.07,.39,.57);
  return build();
}

// Rosy alpine shrubs and exposed shale gather on sheltered ledges.
function rockGarden(k,height,rng){
  for(const [x,z] of [[3.99,5.85],[4.71,7.79],[5.10,7.91],[5.65,8.13],[5.38,8.51],[4.43,8.62],
    [3.63,8.71],[2.29,8.83],[1.80,9.27],[1.10,9.45],[.24,8.69],[-.25,8.29],[.03,7.86],
    [7.6,1.83],[7.43,1.21],[7.29,.60],[6.81,.18],[6.21,.07],[4.81,.24],[4.18,.27]]){
    const y=height(x,z);
    k.part('ridgeStone',x,y-.128,z,.66,.82,.61,'#777268',rng()*Math.PI,0,'stone');
    const moss=rng()>.5?'#536944':'#77834d';
    k.part('canopy',x,y+.18,z,.59+.12*Math.sin(4*x),.48,.54,moss,rng(),0,'foliage');
    for(let j=0;j<4;j++){
      const a=j*1.8;
      k.part('cone',x+Math.cos(a)*.205,y+.344,z+Math.sin(a)*.157,.193,.178,.178,
        j%3?'#d07576':'#f4bdc0',a,0,'foliage');
    }
  }
}

export function wulingLookout(k,group,at,clear,island,helpers){
  const {wulingRoad,loveSign}=helpers;
  const detail=detailing();
  const height=roadEdge(k,group,detail,clear,island,wulingRoad);
  lowerTerrace(k,detail,group,height);
  summit(k,group,height,detail,loveSign);
  group.add(detail.finish(),evening());
  clear(2.66,4.49,7.19,8.22);
  clear(6.56,4.24,3.3,7.92);
  const rng=random(713);
  rockGarden(k,height,rng);
  for(let i=0;i<79;i++){
    const x=i<44?8.3+rng()*2.9:-9.9+rng()*4.35,z=-2.1+rng()*12.36;
    const y=height(x,z);
    k.part(i%3?'canopy':'ridgeStone',x,y+.039,z,.38+rng()*.46,.31+rng()*.39,.51,
      i%3?'#859454':'#999384',rng()*Math.PI,0,i%3?'foliage':'stone');
  }
}
