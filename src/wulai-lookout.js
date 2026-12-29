import {recordRail} from './rail-footprints.js';
import {springBridge} from './wulai-spring.js';
import {scenicLight} from './scenic-light.js';
import * as THREE from 'three';
import {addDistrictSigns} from './district-features.js';
import {nightBatch} from './night-lighting.js';

const cedar='#875234', oak='#cc8e54', dark='#5b382c', teal='#205f5a';
const cream='#f7dda7', vermilion='#cd4128', deck=5.502, station=8.49;
const box=(k,x,y,z,w,h,d,c,finish='timber',angle=0)=>k.part('box',x,y,z,w,h,d,c,angle,0,finish);

// One instanced batch for the sloping rails, truss members and cable.
// Angled members use local +Z so a handrail can follow the grade and bend.
function joinery(group,name){
  const pieces=[];
  function beam(a,b,width,paint,height=width){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
    const obj=new THREE.Object3D();
    obj.position.lerpVectors(start,end,.5);
    obj.lookAt(end);
    obj.scale.set(width,height,start.distanceTo(end)+.003);
    obj.updateMatrix();
    pieces.push([obj.matrix,paint]);
  }
  function finish(){
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial({roughness:.76}),pieces.length);
    mesh.name=name;
    for(const [i,[matrix,c]] of pieces.entries()){
      mesh.setMatrixAt(i,matrix);
      mesh.setColorAt(i,new THREE.Color(c));
    }
    mesh.castShadow=mesh.receiveShadow=true;
    group.add(mesh);
  }
  return {beam,finish};
}

const wireHeight=u=>9.95+2.76*u-1.92*u*(1-u);
const cablePoint=u=>[-7.66+17.01*u,wireHeight(u),2.72];

// Keep the cabin vertical while the wheel assembly follows the cable's sag.
function gondola(group,beam){
  for(let j=0;j<28;j++)beam(cablePoint(j/28),cablePoint((j+1)/28),.033,'#403e37');
  const car=new THREE.Group(), frame=joinery(car,'wulai-car-frame');
  const part=(x,y,z,w,h,d,c)=>frame.beam([x,y,z-d*.5],[x,y,z+d*.5],w,c,h);
  part(0,-.25,0,.075,.51,.076,teal);
  part(0,-.014,0,.29,.098,.115,dark);
  part(0,-.52,0,1.08,.105,.79,cream);
  part(0,-.61,0,1.02,.113,.721,vermilion);
  part(0,-.825,0,.92,.372,.65,'#467285');
  part(0,-1.18,0,1.02,.375,.722,vermilion);
  part(0,-1.378,0,.98,.058,.70,teal);
  for (const s of [-1,1]){
    for(const i of [-1,-.35,.35,1])part(.47*i,-.818,s*.337,.047,.37,.052,cream);
    part(0,-1.065,.363*s,1,.054,.018,cream);
    part(0,-1.214,.363*s,.28,.144,.021,'#f6bf51');
    part(s*.46,-.807,0,.054,.365,.051,cream);
    part(.51*s,-1.065,0,.018,.054,.73,cream);
  }
  frame.finish();
  car.add(nightBatch([{x:0,y:-.815,z:0,w:.935,h:.265,d:.654,paint:'#ffc66a'}]));
  car.name='wulai-cable-car';
  car.userData.move=seconds=>{
    // Twenty seconds per crossing with a four second stop at each end.
    const t=(seconds+12)%48;
    const u=t<20?t/20:t<24?1:t<44?(44-t)/20:0;
    car.position.set(...cablePoint(u*u*(3-2*u)));
  };
  car.userData.move(0);
  group.add(car);
}

export function wulaiLookout(k,group,at,clear,{samplePath,ribbon,trailSurface}){
  const {beam,finish}=joinery(group,'wulai-trestles');
  function support(x,z,top,w=.116){
    const bottom=at(x,z)-.155;
    if(top<=bottom)return;
    box(k,x,(top+bottom)/2,z,w,top-bottom,w,dark);
    if(top-bottom>.46){
      box(k,x,bottom+.195,z,w*1.65,.39,w*1.65,'#888471','stone');
      box(k,x,bottom+.412,z,w*1.28,.059,w*1.28,teal,'metal');
    }
  }
  function platform(left,right,north,south,h){
    const width=right-left,depth=south-north,cx=(left+right)/2;
    const n=Math.ceil(depth/.196);
    for(let i=0;i<n;i++)box(k,cx,h-.057,north+(i+.5)*depth/n,width,.114,depth/n-.004,[oak,'#bd8750','#d29862','#c18650'][i%4]);
    for(const z of [north+.083,south-.083]){
      box(k,cx,h-.19,z,width,.169,.15,cedar);
      for(const x of [left+.13,right-.13])support(x,z,h-.265,.168);
    }
    for(const x of [left+.13,right-.13])box(k,x,h-.196,(north+south)/2,.145,.16,depth-.20,dark);
    clear(cx,(north+south)/2,width+.5,depth+.39);
  }
  function rail(a,b,n=1,light=true){
    recordRail(k,a,b,.066,.55);
    for(const h of [.178,.342,.55]){
      beam([a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],h>.5?.066:.022,h>.5?oak:teal);
    }
    for(let i=0;i<=n;i++){
      const [x,y,z]=a.map((v,j)=>v+(b[j]-v)*i/n);
      box(k,x,y+.24,z,.072,.57,.072,teal,'metal');
      if(light&&i%2===0)k.lamp(x,y+.493,z,.087,.074,.087,'#ffda8c');
    }
  }
  function fence(x,z,u,v,h,n){rail([x,h,z],[u,h,v],n)}

  // The trail is graded using both edges, then eased over the rock ribs.
  // Its end grain is flush with the boarding platform and the lower deck.
  function walk(path,y,name){
    const points=samplePath(path,.204);
    const rows=points.map(([x,z],i)=>{
      const [lx,lz]=points[Math.max(0,i-1)], [rx,rz]=points[Math.min(i+1,points.length-1)];
      const len=Math.hypot(rx-lx,rz-lz);
      const dx=.493*(rz-lz)/len,dz=.493*(lx-rx)/len;
      const base=Math.max(at(x-dx,z-dz),at(x+dx,z+dz),at(x,z))+.155;
      return {x,z,dx,dz,base,distance:i?Math.hypot(x-lx,z-lz):0};
    });
    rows[0].base=y;
    for(let i=rows.length-1;i>0;i--)rows[i-1].base=Math.max(rows[i-1].base,rows[i].base-.55*rows[i].distance);
    for(let i=1;i<rows.length;i++)rows[i].base=Math.max(rows[i].base,rows[i-1].base-.55*rows[i].distance);
    const end=rows.at(-1);
    rail([end.x-end.dx,end.base,end.z-end.dz],[end.x+end.dx,end.base,end.z+end.dz]);
    const route=ribbon(points,.986,(_x,_z,i)=>rows[i].base,trailSurface('#bc855a'));
    route.name=name;
    group.add(route);
    for(const side of [-1,1]){
      let last;
      for(const [i,{x,z,dx,dz,base}] of rows.entries()){
        if(i%4 && i!==rows.length-1)continue;
        const px=x+side*dx,pz=z+side*dz;
        support(px,pz,base-.026);
        const point=[px,base,pz];
        if(last){
          rail(last,point,1,i%16===0);
          beam([last[0],last[1]-.085,last[2]],[px,base-.085,pz],.094,cedar,.159);
        }
        last=point;
        if(side===1)clear(x,z,1.88,1.84);
      }
    }
  }
  walk([[-4.46,-3.28],[-4.46,-4.21],[-3.18,-6.82],[-3.16,-11.13],[-3.31,-15.1]],station,'wulai-lovers-trail');
  walk([[-6.99,6.22],[-6.99,6.96],[-7.82,8.62],[-8.64,10.43],[-10.06,12.3]],deck,'wulai-river-walk');

  // Low, open viewing rail facing the falls. No uprights in the photo axis.
  platform(-7.75,-3.86,3.86,6.22,deck);
  fence(-3.91,3.92,-3.91,6.17,deck,3);
  fence(-3.95,6.17,-6.46,6.17,deck,3);
  fence(-7.52,6.17,-7.70,6.17,deck,1);
  fence(-7.70,6.17,-7.70,3.92,deck,3);
  fence(-7.70,3.92,-5.03,3.92,deck,3);
  for(const s of [-1,1]){
    const z=5.04+s*.74;
    box(k,-7.19,deck+.15,z,.47,.3,.14,dark);
    beam([-4,deck-1.85,4.986+s*.96],[-4,deck-.232,4.986-s*.96],.095,cedar);
    beam([-4,deck-1.76,5.04+s*1.09],[-5.39,deck-.22,5.04+s*1.09],.108,cedar);
  }
  for(let i=0;i<4;i++)box(k,-7.36+.118*i,deck+.322,5.04,.109,.063,1.84,'#e1a15d');
  for(let i=0;i<3;i++)box(k,-7.405,deck+.435+.108*i,5.04,.05,.094,1.86,cedar);
  for(const z of [4.26,5.82])box(k,-7.405,deck+.42,z,.088,.77,.092,dark);
  box(k,-5.73,deck-.239,5.09,3.85,.22,.136,cedar);
  support(-5.73,6.14,deck-.214,.16);
  support(-5.73,3.94,deck-.214,.16);

  // From the viewing terrace to the railway platform.
  const rise=station-deck, count=22;
  for(let i=0;i<count;i++){
    const z=3.86-4.54*(i+.5)/count,y=deck+rise*(i+1)/count;
    box(k,-4.46,y-.084,z,1.04,.168,4.54/count,i%2?'#b37446':'#c9854c');
    if(i%4===0)k.lamp(-4.46,y-.061,z+.104,.61,.033,.012,'#ffe09d');
  }
  for(const x of [-4.943,-3.977]){
    rail([x,deck,3.86],[x,station,-.68],6);
    beam([x,deck-.081,3.86],[x,station-.081,-.68],.135,dark,.18);
    for(let i=1;i<5;i++)support(x,3.86-4.54*i/5,deck+rise*i/5-.124);
  }
  clear(-4.46,1.59,1.33,4.58);

  // The original mountain tram terminus and the higher aerial tramway
  // share a continuous, boarded transfer passage.
  platform(-6.54,-3.84,-3.28,-.68,station);
  platform(-6.54,-5.45,-.68,1.75,station);
  fence(-6.49,-.65,-6.49,1.75,station,3);
  fence(-5.505,-.65,-5.505,1.75,station,3);
  fence(-3.89,-3.23,-3.89,-2.58,station,1);
  fence(-3.89,-1.38,-3.89,-.73,station,1);
  springBridge(k,{box,beam,station,clear,support,platform,fence});
  for(const [i,z] of [-3,-1.89,-.89].entries()){
    for(const x of [-6.34,-4.05]){
      if(i===1 && x===-4.05)continue; // Open the east bay for the suspension bridge.
      box(k,x,station+.772,z,.113,1.546,.113,cedar);
      box(k,x,station+.101,z,.164,.202,.164,'#8e8f84','stone');
      beam([x,station+1.07,z],[-5.19+(x+5.19)*.68,station+1.514,z],.087,cedar);
      if(i!==1)k.lamp(x,station+1.34,z+.077,.122,.157,.067,'#ffcd75');
    }
    box(k,-5.19,station+1.504,z,2.83,.112,.136,dark);
  }
  k.part('roof',-5.19,station+1.84,-1.98,3.08,.672,3.02,teal,0,0,'roof');
  for(const s of [-1,1]){
    box(k,-5.19+1.48*s,station+1.549,-1.98,.094,.073,3.095,cream);
    for(let i=0;i<=12;i++){
      const z=-3.47+i*.248;
      beam([-5.19,station+2.166,z],[-5.19+1.411*s,station+1.615,z],.039,'#51917b');
    }
    for(const z of [-3.501,-.46]){
      beam([-5.19,station+2.17,z],[-5.19+1.44*s,station+1.593,z],.06,cream);
    }
  }
  box(k,-5.19,station+2.185,-1.98,.143,.094,3.15,dark);
  box(k,-5.19,station+1.284,-.54,1.53,.337,.088,dark);
  addDistrictSigns(group,[{x:-5.19,y:station+1.284,z:-.492,width:1.46,height:.286,text:['瀑布站'],color:'#7a3c2d'}]);
  for(let i=0;i<9;i++)box(k,-6.46,station+.01,-3.09+i*.272,.069,.023,.228,'#feb94e','metal');
  for(let i=0;i<=21;i++){
    const z=-1.24-i*.312;
    box(k,-7.035,station-.126,z,.948,.126,.311,'#807d74','stone');
    box(k,-7.035,station-.019,z,.814,.096,.129,dark);
    if(i%3===0)for(const x of [-7.36,-6.71])support(x,z,station-.164,.122);
    if(i%4===0)clear(-7.035,z,1.31,1.99);
  }
  for(const x of [-7.284,-6.786]){
    box(k,x,station+.063,-4.52,.051,.078,6.865,'#919e98','metal');
    box(k,x,station+.273,-1.183,.087,.449,.13,teal,'metal');
  }
  box(k,-7.035,station+.39,-1.106,.828,.179,.106,vermilion);
  for(const x of [-7.307,-6.763])k.lamp(x,station+.39,-1.047,.115,.102,.018,'#ffac6d');

  // Preserved open-sided narrow gauge trolley on the station siding.
  const tx=-7.035,tz=-2.45;
  box(k,tx,station+.302,tz,.889,.154,1.97,teal,'metal');
  box(k,tx,station+.427,tz,.951,.111,2.03,'#ecb54e','metal');
  box(k,tx,station+1.286,tz,1.06,.114,2.14,vermilion,'metal');
  box(k,tx,station+1.352,tz,.89,.058,1.99,cream,'metal');
  for(const s of [-1,1]){
    for(const d of [-1,1]){
      box(k,tx+s*.268,station+.185,tz+d*.661,.093,.17,.257,'#383734','metal');
      box(k,tx+s*.426,station+.855,tz+d*.932,.06,.79,.061,vermilion,'metal');
    }
    box(k,tx,station+.655,tz+s*.958,.881,.351,.091,vermilion,'metal');
    box(k,tx,station+.829,tz+s*.96,.925,.06,.115,cream,'metal');
    box(k,tx+s*.425,station+.835,tz,.051,.89,.056,vermilion,'metal');
    k.lamp(tx+s*.33,station+.663,tz+1.012,.124,.105,.018,'#ffe190');
  }
  for(let i=-1;i<=1;i++){
    box(k,tx,station+.561,tz+i*.594,.751,.138,.244,cedar);
    box(k,tx,station+.699,tz+i*.594-.124,.773,.235,.065,oak);
  }
  for(const z of [-1.76,-2.66])k.lamp(tx,station+1.213,z,.54,.039,.074,'#ffd583');
  for(const x of [-6.8,-7.27])box(k,x,station+.209,-7.931,.101,.36,.132,teal,'metal');
  box(k,tx,station+.37,-7.931,.85,.143,.109,vermilion);
  fence(-6.46,-3.223,-4.994,-3.223,station,2);
  fence(-5.39,-.751,-4.985,-.751,station,1);
  fence(-8.67,1.82,-6.575,1.82,station,3);
  beam([-8.59,station-2.9,3.59],[-5.58,station-.23,3.59],.104,cedar);
  beam([-8.59,station-.23,3.59],[-5.58,station-2.9,3.59],.104,cedar);

  // Terminal frames straddle the cable without obstructing the cabin.
  platform(-8.72,-5.45,1.75,3.68,station);
  platform(8.31,10.39,1.75,3.68,11.25);
  fence(-5.51,1.76,-5.51,3.64,station,2);
  fence(-5.53,3.64,-8.67,3.64,station,4);
  for(const index of [0,1]){
    const [x,y,z]=cablePoint(index),s=index?1:-1;
    const h=y-1.46;
    for(const dx of [-.778,.778]){
      for(const dz of [-.70,.70]){
        box(k,x+dx,h+.91,z+dz,.091,1.82,.091,teal,'metal');
        box(k,x+dx,h+.11,z+dz,.16,.22,.16,dark);
        beam([x+dx,h+1.39,z+dz],[x+dx,h+1.816,z+dz*.39],.072,teal);
      }
      box(k,x+dx,h+1.83,z,.139,.103,1.93,dark);
      box(k,x+dx,h+1.655,z,.072,.297,.091,teal,'metal');
      k.lamp(x+dx,h+1.707,z+.727,.127,.114,.113,'#ffcd86');
    }
    k.part('roof',x,h+2.077,z,2.23,.408,2.35,'#cb6a39',Math.PI/2,0,'roof');
    box(k,x,h+2.284,z,2.36,.079,.095,dark);
    for(const side of [-1,1])box(k,x,h+1.883,z+side*1.071,2.42,.086,.072,cream);
    fence(x+s*.98,1.81,x+s*.98,3.64,h,2);
    if(index)for(const pz of [1.81,3.64])fence(x-.97,pz,x+.97,pz,h,2);
    clear(x,z,2.76,2.56);
  }
  clear(.85,2.72,17.5,1.27);
  nightPools(group);
  gondola(group,beam);
  finish();
}

// One additive mesh for the warm light under each canopy and along the promenade.
function nightPools(group){
  const {light,build}=scenicLight('wulai-lanterns');
  const pool=(x,y,z,w,d)=>light(x,y+.008,z,w,d);
  pool(-5.2,station,-1.99,1.23,1.24);
  pool(6.037,station,-1.98,.473,1.21);
  pool(7.05,station,.037,.218,.61);
  pool(-7.58,station,2.72,.95,.934);
  pool(9.35,11.25,2.72,.95,.93);
  for(const x of [-4.29,-5.88])pool(x,deck,5.76,.41,.406);
  pool(-4.325,deck,4.39,.44,.465);
  for(let i=0;i<22;i+=4)pool(-4.46,deck+(station-deck)*(i+1)/22,3.86-4.54*(i+.5)/22,.494,.098);
  group.add(build());
}
