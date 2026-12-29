import {recordRail} from './rail-footprints.js';
import {AdditiveBlending, MeshBasicMaterial, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshStandardMaterial, Vector3} from 'three';
import {markNightLight} from './night-lighting.js';
import {groundHeight} from './okinawa.js';
import {northHill} from './north-hill-site.js';

const {deck:Y,west,east,back,front,bow,stair,liftZ}=northHill;
const cedar='#98533a',heart='#653e30',oak='#d59256',pine='#345b55',bronze='#b58349';
const pi=Math.PI, tau=pi*2;
const box=(k,x,y,z,w,h,d,color,surface='timber',angle=0)=>k.part('box',x,y,z,w,h,d,color,angle,0,surface);
const post=(k,x,y,z,w,h,color)=>k.part('column',x,y,z,w,h,w,color,0,0,'metal');

// The hip tiles, diagonal joinery and curved handrails share one draw call.
// Coordinates stay in the island frame so the piles can sample the actual hill.
function fittings(){
  const positions=[],colors=[],v=new Color();
  function face(a,b,c,d,paint){
    v.set(paint);
    for(const pt of [a,b,c,a,c,d]){
      positions.push(...pt);
      colors.push(v.r,v.g,v.b);
    }
  }
  function rod(a,b,r,paint,n=6){
    const p=new Vector3(...a),q=new Vector3(...b),u=q.clone().sub(p).normalize();
    const across=new Vector3(0,Math.abs(u.y)>.98?0:1,Math.abs(u.y)>.98?1:0).cross(u).normalize();
    const vertical=u.clone().cross(across);
    const ring=(pt,i)=>pt.clone().addScaledVector(across,r*Math.cos(tau*i/n)).addScaledVector(vertical,r*Math.sin(tau*i/n)).toArray();
    for(let i=0;i<n;i++)face(ring(p,i),ring(p,i+1),ring(q,i+1),ring(q,i),paint);
  }
  function finish(){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
    geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
    geometry.computeVertexNormals();
    const mesh=new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,side:DoubleSide,roughness:.78}));
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.name='north-hill-joinery';
    return mesh;
  }
  return {face,rod,finish};
}

// Sweep a gently dished red-tile roof from the short ridge out to four
// upturned corners. The white lime seams run down each hip to the eaves.
function shelter(k,{face,rod}){
  const x=-8.60,z=-14.46,eaves=Y+1.97;
  const w=1.98,d=1.53,peak=.59;
  const corners=[[-1,-1],[1,-1],[1,1],[-1,1]];
  const terra=['#c45b3c','#b05036','#c05537','#d16b46','#b55034'];
  for(let side=0;side<4;side++){
    const [a,b]=corners[side],[c,f]=corners[(side+1)%4];
    // u runs along a row of tiles, t runs from the ridge to the eave.
    function sample(u,t,dy=0){
      const lateral=(a+(c-a)*u)*(peak+(w-peak)*t),depth=(b+(f-b)*u)*t;
      const rise=.81*(1-t)**1.46+.185*Math.pow(Math.abs(lateral/w*depth),3);
      return [x+lateral,eaves+rise+dy,z+depth*d];
    }
    const count=side%2?18:24;
    for(let i=0;i<count;i++){
      const u=i/count,r=(i+1)/count;
      for(let j=0;j<6;j++){
        const t=j/6,h=(j+1)/6;
        face(sample(u,t),sample(r,t),sample(r,h),sample(u,h),terra[(i+3*j+side)%5]);
        if(t>.25||side%2===0)rod(sample(u,t,.006),sample(u,h,.006),.021,'#e48354',5);
      }
      face(sample(u,1),sample(r,1),sample(r,1,-.082),sample(u,1,-.082),'#833824');
      rod(sample(u,1,-.082),sample(r,1,-.082),.026,'#f2d4a8');
      rod(sample(u,1,-.135),sample(r,1,-.135),.046,heart);
    }
    for(let i=0;i<8;i++){
      rod(sample(0,i/8,.025),sample(0,(i+1)/8,.025),.068,'#f0d4aa',8);
      rod(sample(0,i/8,.083),sample(0,(i+1)/8,.083),.034,'#ac412d');
    }
    const [cx,cy,cz]=sample(0,1);
    k.part('sphere',cx,cy+.048,cz,.136,.145,.136,'#cd6839');
  }
  box(k,x,eaves+.82,z,1.39,.13,.134,'#f4dbb7','stone');
  rod([x-.76,eaves+.90,z],[x+.76,eaves+.90,z],.067,'#b94730',10);
  for(const s of [-1,1]){
    const bx=x+s*1.49;
    box(k,bx,eaves-.17,z,.115,.155,2.84,heart);
    box(k,x,eaves-.17,z+s*1.05,3.68,.175,.134,heart);
    box(k,x,eaves-.09,z+s*1.05,3.75,.039,.15,oak);
    for(const t of [-1,1]){
      const bz=z+t*1.05;
      box(k,bx,Y+.88,bz,.147,1.76,.147,cedar);
      box(k,bx,Y+.075,bz,.224,.15,.224,'#a59881','stone');
      box(k,bx,Y+.183,bz,.175,.076,.175,pine,'metal');
      box(k,bx,Y+1.63,bz,.24,.115,.25,oak);
      box(k,bx,Y+1.72,bz,.41,.09,.28,cedar);
      rod([bx,Y+1.28,bz],[bx-s*.43,Y+1.74,bz],.062,cedar,8);
      rod([bx,Y+1.28,bz],[bx,Y+1.74,bz-t*.41],.062,cedar,8);
    }
    // Slatted backrest and seat overlooking the runway.
    box(k,x+s*.79,Y+.166,z-.67,.12,.332,.335,heart);
    box(k,x+s*.79,Y+.432,z-.848,.071,.64,.07,heart);
    const lx=x+s*1.08;
    post(k,lx,Y+1.57,z+.97,.021,.31,heart);
    k.part('cylinder',lx,Y+1.401,z+.97,.184,.246,.184,'#ffbb6a');
    for(const h of [1.27,1.53])post(k,lx,Y+h,z+.97,.209,.04,pine);
    k.lamp(lx,Y+1.40,z+.97,.16,.219,.16,'#ffde95');
  }
  for(let i=0;i<3;i++){
    box(k,x,Y+.35,z-.785+i*.126,2.03,.056,.119,'#dba064');
    box(k,x,Y+.467+i*.108,z-.796,2.03,.09,.04,'#b77644');
  }
  for(let i=0;i<8;i++)box(k,x-1.315+i*.374,eaves-.139,z,.051,.076,2.89,cedar);
  box(k,x,Y+1.72,z+1.137,1.16,.28,.058,oak);
  box(k,x,Y+1.72,z+1.17,1.11,.23,.025,pine);
  for(let i=-1;i<=1;i++){
    const bx=x+i*.19;
    for(const s of [-1,1])rod([bx,Y+1.795,z+1.189],[bx+s*.104,Y+1.665,z+1.189],.016,'#ffe6ab');
  }
}

function pile(k,x,z,top,width=.18){
  const surface=groundHeight(x,z);
  if(top<=surface)return;
  const base=surface-.17;
  box(k,x,(top+base)/2,z,width,top-base,width,heart);
  const h=Math.min(.37,top-base);
  box(k,x,base+h/2,z,width*1.57,h,width*1.57,'#8b8376','stone');
  if(top-base>.55)box(k,x,base+.39,z,width*1.14,.062,width*1.14,pine,'metal');
}

// Linear deck boards with a radial outer fascia, no overlapping top faces.
function platform(k,detail){
  const {rod,face}=detail;
  const timber=['#d89d62','#ce9257','#d7a169','#d0965d','#dba36b'];
  const step=(front-back)/19;
  for(let i=0;i<19;i++)box(k,(west+east)/2,Y-.061,back+(i+.5)*step,east-west,.122,step-.004,timber[i%5]);
  for(const x of [-10.27,-8.1,-5.36]){
    box(k,x,Y-.218,(front+back)/2,.204,.192,front-back,cedar);
    for(const z of [back+.30,front-.18])pile(k,x,z,Y-.309,.217);
  }
  for(const z of [back+.08,front-.08])box(k,(west+east)/2,Y-.212,z,east-west,.187,.145,heart);
  // A half-ellipse is cut into matching parallel strips.
  const edge=angle=>[bow.x+bow.rx*Math.cos(angle),front+bow.rz*Math.sin(angle)];
  const rim=[];
  for(let j=0;j<=24;j++)rim.push(edge(pi*j/24));
  for(let j=0;j<12;j++){
    const [x,z]=rim[j],[nx,nz]=rim[j+1];
    const lx=2*bow.x-x,ln=2*bow.x-nx;
    face([lx,Y,z],[ln,Y,nz],[nx,Y,nz],[x,Y,z],timber[(j+3)%5]);
    face([lx,Y-.145,z],[x,Y-.145,z],[nx,Y-.145,nz],[ln,Y-.145,nz],heart);
    if(j>0)rod([lx,Y,z],[x,Y,z],.006,'#986340',4);
  }
  for(const x of [-7.47,-5.57]){
    pile(k,x,-11.78,Y-.247,.212);
    box(k,x,Y-.207,-12.32,.19,.124,1.47,heart);
    rod([x,Y-1.38,-11.78],[x,Y-.26,-12.60],.077,cedar);
    rod([x,Y-1.84,-11.78],[-6.52,Y-.22,-11.78],.073,cedar);
  }
  function rail(points,curved=false){
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i];
      if(!curved||i%4===0){
        box(k,x,Y+.335,z,.078,.67,.078,pine,'metal');
        box(k,x,Y+.042,z,.126,.084,.126,bronze,'metal');
        box(k,x,Y+.651,z,.109,.077,.109,oak);
        if(i%2===0)k.lamp(x,Y+.574,z,.084,.063,.084,'#ffce83');
      }
      if(!i)continue;
      const [a,b]=points[i-1];
      recordRail(k,[a,Y+.659,b],[x,Y+.659,z],.082);
      if(curved)face([x,Y,z],[a,Y,b],[a,Y-.26,b],[x,Y-.26,z],i%2?cedar:'#aa623b');
      for(const h of [.20,.39,.659])rod([a,Y+h,b],[x,Y+h,z],h>.6?.041:.012,h>.6?oak:pine,6);
    }
  }
  const line=(a,b,n)=>Array.from({length:n+1},(_,i)=>a.map((v,j)=>v+(b[j]-v)*i/n));
  rail(rim,true);
  rail(line([east-.04,front-.05],[east-.04,back+.041],4));
  rail(line([east-.04,back+.041],[west+.043,back+.041],6));
  rail(line([west+.043,back+.041],[west+.043,front-.044],4));
  rail(line([west+.043,front-.044],[stair.end,front-.044],2));
  // Keep the last .06 beside the bow free of a second overlapping post.
  const edgeX=stair.end+1.13;
  rail(line([edgeX+.04,front+.03],[edgeX+.04,-10.65],2));
  rail([[edgeX+.04,-10.65],[stair.end,-10.65]]);
  for(let i=0;i<11;i++)box(k,stair.end+.565,Y-.064,front+(i+.5)*1.95/11,1.13,.128,1.95/11-.004,timber[(i+1)%5]);
  for(const x of [stair.end+.1,edgeX-.12]){
    box(k,x,Y-.215,front+.97,.134,.174,1.94,cedar);
    pile(k,x,-10.81,Y-.294);
    rod([x,Y-1.42,-10.81],[x,Y-.245,-11.86],.074,cedar);
  }
}

// The east curb is oblique. Fan the landing paving into its contour,
// matching the rendered height at the outside edge and both boarding bays.
export function approachPoint(u,t){
  const z=-12.60+1.96*t;
  const curb=-14.63-1.02*t;
  const x=curb+(stair.start-curb)*u;
  const foot=groundHeight(curb,z)+.026;
  return [x,foot+(stair.base-foot)*Math.min(1,u/.82),z];
}
function path(k,{rod,face}){
  const {start,end,z,base,width,steps}=stair;
  const dx=(end-start)/steps,dy=(Y-base)/steps;
  const courses=[0,.21,.42,.63,.82,1];
  for(let i=1;i<courses.length;i++){
    const u=courses[i-1],v=courses[i];
    for(let j=0;j<8;j++){
      const a=approachPoint(u,j/8),b=approachPoint(v,j/8),c=approachPoint(v,(j+1)/8),d=approachPoint(u,(j+1)/8);
      face(a,d,c,b,j%2?'#c6b397':'#d4c1a5');
      const lower=([x,y,z])=>[x,y-1.2,z];
      if(j===0)face(a,b,lower(b),lower(a),'#987a64');
      if(j===7)face(c,d,lower(d),lower(c),'#987a64');
      if(v===1)face(b,c,lower(c),lower(b),'#92735b');
    }
  }
  for(let i=0;i<steps;i++){
    const x=start+(i+.5)*dx,y=base+(i+1)*dy;
    box(k,x,y-dy*.59,z,dx,dy*1.18,width,i%3?'#b57449':'#c18454');
    box(k,x-dx*.36,y+.004,z,.026,.009,width-.07,'#f2cd84','metal');
    if(i%4===0)k.lamp(x-.086,y-.084,z,.011,.033,.548,'#ffc578');
  }
  for(const side of [-1,1]){
    const pz=z+side*.493;
    recordRail(k,[start,base+.64,pz],[end,Y+.64,pz],.084);
    for(const level of [-.141,.283,.64]){
      rod([start,base+level,pz],[end,Y+level,pz],level<0?.104:level>.5?.042:.017,level<0?heart:level>.5?oak:pine,8);
    }
    for(let i=0;i<=steps;i+=5){
      const x=start+i*dx,y=base+i*dy;
      box(k,x,y+.269,pz,.066,.763,.064,pine,'metal');
      if(i%10===0)k.lamp(x,y+.561,pz,.075,.062,.075,'#ffd98c');
      if(i%10===0)pile(k,x,pz,y-.172,.147);
    }
  }
  // An independent carriage runs beside the stair. The sloping rails
  // stay under its uphill edge, never through the level passenger deck.
  for(const offset of [-.273,.273]){
    const pz=liftZ+offset;
    rod([start,railY(start),pz],[end,railY(end),pz],.061,pine,8);
    for(let i=0;i<=4;i++){
      const x=start+(end-start)*i/4;
      pile(k,x,pz,railY(x),.121);
    }
  }
  const edge=-10.621;
  recordRail(k,[start,base+.6,edge],[end,Y+.6,edge],.062);
  rod([start,base+.6,edge],[end,Y+.6,edge],.031,bronze);
  for(let i=0;i<=6;i++){
    const x=start+5*dx*i,y=base+5*dy*i, bottom=railY(x);
    post(k,x,(y+.6+bottom)*.5,edge,.055,y+.6-bottom,pine);
    box(k,x,bottom-.061,liftZ,.097,.106,.923,pine,'metal');
    k.lamp(x,y+.576,edge,.061,.081,.061,'#ffe199');
  }
  // Triangulate the two most exposed bays above the rock face.
  for(const s of [-1,1]){
    const x=-8.62+s*.45;
    rod([x,Y-1.94,-10.81],[x-s*.90,Y-.30,-10.81],.057,cedar);
    rod([x,Y-1.28,-10.81],[-8.62,Y-.27,-10.81],.05,cedar);
  }
  for(const s of [0,1]){
    const x=s?end+.8:start-.124, y=s?Y:base;
    post(k,x,y+.331,liftZ-.422,.08,.682,pine);
    box(k,x,y+.635,liftZ-.422,.137,.183,.108,pine,'metal');
    k.lamp(x,y+.662,liftZ-.365,.07,.047,.014,'#82ebcb');
  }
}

function instruments(k,{rod}){
  const x=-6.18,z=-13.92;
  // Inlaid compass rose, aligned with the map north rather than the view.
  for(const [diam,h,color] of [[1.61,.012,bronze],[1.494,.018,pine],[1.346,.023,'#efd39c'],[1.30,.029,'#426963']])
    k.part('cylinder',x,Y+.5*h,z,diam,h,diam,color,0,0,'metal');
  for(let i=0;i<16;i++){
    const a=i*pi/8,dx=Math.sin(a),dz=Math.cos(a);
    const len=i%2?.058:i%4?.371:.594;
    const px=x+dx*.613,pz=z+dz*.613;
    rod([px,Y+.038,pz],[px-dx*len,Y+.038,pz-dz*len],i%2?.011:.023,i===8?'#f17849':'#ffe0a7',5);
    if(i%2===0)for(const sign of [-1,1]){
      rod([x+dx*len,Y+.038,z+dz*len],[x+sign*dz*.10,Y+.038,z-sign*dx*.10],.014,'#efc77c',4);
    }
  }
  post(k,x,Y+.044,z,.189,.039,bronze);
  // A pair of binocular barrels, focus drum, brass pivot and enamel plinth.
  const ox=-7.51,oz=-12.01;
  for(const [dy,w,h,color] of [[.038,.359,.076,heart],[.106,.253,.065,bronze],[.451,.131,.678,pine],[.733,.202,.069,bronze],[.815,.103,.135,pine]])
    post(k,ox,Y+dy,oz,w,h,color);
  box(k,ox,Y+.91,oz,.41,.166,.145,pine,'metal');
  for(const s of [-1,1]){
    const tx=ox+s*.102;
    for(const [dz,r,l,c] of [[0,.189,.356,'#ebae4f'],[.156,.198,.089,pine],[.204,.147,.013,'#7acfc4'],[-.198,.139,.089,heart]]){
      k.part('cylinder',tx,Y+.972-dz*.2,oz+dz,r,l,r,c,0,pi/2+.2,'metal');
    }
  }
}

export function northHillBuilding(k){
  const detail=fittings();
  platform(k,detail);
  path(k,detail);
  shelter(k,detail);
  instruments(k,detail);
  return detail.finish();
}

const travel=stair.end-stair.start-.826;
const railY=x=>stair.base-.573+(x-stair.start-.413)*(Y-stair.base)/travel;

// Eight seconds between landings, with time to roll aboard at either end.
export function liftPosition(seconds,still=false){
  const t=still?0:seconds%30;
  const u=t<7?0:t<15?(t-7)/8:t<22?1:(30-t)/8;
  const f=u*u*(3-2*u);
  return [stair.start+.413+travel*f,stair.base+(Y-stair.base)*f,liftZ];
}

export function addHillLift(building,k){
  box(k,0,-.061,0,.817,.122,.732,pine,'metal');
  box(k,0,-.012,0,.774,.031,.672,'#c8b99b','metal');
  for(const s of [-1,1]){
    box(k,s*.376,.006,0,.047,.016,.698,'#f4af3d','metal');
    box(k,0,.493,s*.323,.72,.043,.042,oak);
    for(const t of [-1,1])box(k,t*.334,.213,s*.32,.036,.55,.038,pine,'metal');
    box(k,0,.26,s*.324,.686,.402,.028,'#307177','metal');
    box(k,0,.285,s*.349,.38,.066,.02,'#ffd17c','metal');
  }
  for(const s of [-1,1]){
    box(k,0,-.366,s*.268,.109,.476,.085,pine,'metal');
    box(k,0,-.522,s*.268,.21,.115,.144,bronze,'metal');
  }
  const cabin=k.build();
  cabin.name='north-hill-lift';
  cabin.position.set(...liftPosition(0));
  building.add(cabin,eveningLight());
}

// Warm pools are baked into one additive surface batch. They disappear
// with the other lamps at dawn, with no extra lights on the whole map.
function eveningLight(){
  const vertices=[],colors=[];
  const tint=new Color('#ffa64a');
  function pool(x,y,z,rx,rz,gain){
    function point(r,i){
      const a=i*pi/10;
      vertices.push(x+rx*r*Math.cos(a),y,z+rz*r*Math.sin(a));
      const n=gain*(1-r*r)**2;
      colors.push(n*tint.r,n*tint.g,n*tint.b);
    }
    for(let j=0;j<4;j++)for(let i=0;i<20;i++){
      point(j/4,i);point((j+1)/4,i+1);point((j+1)/4,i);
      if(j){point(j/4,i);point(j/4,i+1);point((j+1)/4,i+1);}
    }
  }
  for(const x of [-9.52,-7.65])pool(x,Y+.008,-13.98,1.03,1.34,.48);
  pool(-8.58,Y+.39,-15.15,.99,.165,.32);
  for(let i=1;i<6;i++){
    const a=i*pi/6;
    pool(bow.x+1.19*Math.cos(a),Y+.018,front+1.17*Math.sin(a),.31,.292,.36);
  }
  for(let i=1;i<=stair.steps;i+=4)pool(stair.start+(stair.end-stair.start)*(i-.5)/stair.steps,
    stair.base+(Y-stair.base)*i/stair.steps+.009,stair.z,.08,.49,.58);
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(vertices,3));
  g.setAttribute('color',new Float32BufferAttribute(colors,3));
  const mesh=new Mesh(g,new MeshBasicMaterial({vertexColors:true,transparent:true,
    depthWrite:false,toneMapped:false,blending:AdditiveBlending}));
  mesh.name='north-hill-lanterns';
  mesh.raycast=()=>{};
  return markNightLight(mesh);
}
