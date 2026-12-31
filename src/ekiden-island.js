import {
  BoxGeometry,BufferGeometry,CanvasTexture,Color,CylinderGeometry,DoubleSide,
  Float32BufferAttribute,Group,IcosahedronGeometry,InstancedMesh,MathUtils,
  Mesh,MeshBasicMaterial,MeshStandardMaterial,Object3D,PlaneGeometry,
  SRGBColorSpace,Vector3
} from 'three';
import {hillCourse,hillSide,hillHalfWidth,lakeLoop} from './ekiden-hill.js';

const {smoothstep,lerp}=MathUtils;
const {sin,cos,PI,hypot,abs,max,min}=Math;
const rock='#756759',cedar='#46413d',ink='#263639',gilt='#f4b959',lacquer='#c34124',
  plaster='#ffebca',wood='#8b4c36',pine='#245449';
const up=new Vector3(0,1,0);

// One batch per shape or lighting treatment. On night changes only the
// emissive colours are updated; the scene never needs a per-frame tick.
function workshop(group){
  const batches=new Map(),pose=new Object3D(),tint=new Color(),ember=[];
  const shapes={
    beam:()=>new BoxGeometry(),
    post:()=>new CylinderGeometry(.5,.5,1,9),
    crown:()=>new CylinderGeometry(.045,.5,1,7,1,true),
    pebble:()=>new IcosahedronGeometry(.5,0),
    paper:()=>new CylinderGeometry(.45,.46,1,9)
  };
  function stamp(kind,x,y,z,w,h,d,color,ry=0,rx=0,rz=0,glow=false){
    const id=kind+(glow?'-lit':'');
    if(!batches.has(id))batches.set(id,{kind,glow,pieces:[]});
    pose.position.set(x,y,z);
    pose.scale.set(w,h,d);
    if(ry?.isQuaternion)pose.quaternion.copy(ry);
    else pose.rotation.set(rx,ry,rz,'YXZ');
    pose.updateMatrix();
    batches.get(id).pieces.push([pose.matrix.clone(),color]);
  }
  function between(a,b,w,color){
    const v=b.clone().sub(a);
    pose.quaternion.setFromUnitVectors(up,v.clone().normalize());
    stamp('post',(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2,w,v.length()+.008,w,color,pose.quaternion);
  }
  function finish(){
    for(const [id,{kind,pieces,glow}] of batches){
      const mat=new MeshStandardMaterial({roughness:kind==='paper'?.54:.85});
      if(glow)ember.push({kind,mat});
      const mesh=new InstancedMesh(shapes[kind](),mat,pieces.length);
      mesh.name='hakone-'+id;
      for(const [i,[matrix,color]] of pieces.entries()){
        mesh.setMatrixAt(i,matrix);
        mesh.setColorAt(i,tint.set(color));
      }
      mesh.receiveShadow=!glow;
      mesh.castShadow=!glow&&kind!=='pebble';
      group.add(mesh);
    }
  }
  return {stamp,between,finish,ember,box:(...args)=>stamp('beam',...args)};
}

function surface(group,id,positions,colors,faces,double=false){
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const paint=new MeshStandardMaterial({vertexColors:true,roughness:.88});
  if(double)paint.side=DoubleSide;
  const mesh=new Mesh(geometry,paint);
  mesh.name=id;
  mesh.receiveShadow=true;
  group.add(mesh);
  return mesh;
}

// Samples are shared with the race path. Round each bend into the hillside
// and make the terrain slightly lower than the entire paved cross section.
function landscape(group,course,lap){
  const level=lap[0].y,grid=new Map();
  for(const p of [...course,...lap]){
    if(p.x<13)continue;
    // A local lookup avoids scanning the entire course per terrain vertex.
    const x=Math.floor(p.x/3),z=Math.floor(p.z/3);
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const k=i*128+j;
      if(!grid.has(k))grid.set(k,[]);
      grid.get(k).push(p);
    }
  }
  function near(x,z){
    const points=grid.get(Math.floor(x/3)*128+Math.floor(z/3));
    let best=9,y=0;
    if(points)for(const p of points){
      const d=(p.x-x)**2+(p.z-z)**2;
      if(d<best){best=d;y=p.y;}
    }
    return {distance:Math.sqrt(best),y};
  }
  const lake=(x,z)=>hypot((x-36.15)/3.3,(z-120.55)/2.23);
  const town=(x,z)=>max(abs(x-26.9)/3.15,abs(z-114.3)/3.68);
  function top(x,z){
    const a=Math.atan2(z-108,x-36);
    const r=hypot((x-36)/18.3,(z-108)/19.7)+.024*sin(9*a)+.019*cos(5*a);
    const ridge=hypot((x-43.25)*.93,z-96);
    const u=Math.atan2(z-96,x-43.25);
    const facets=.2*sin(u*13+.44*ridge)+.37*sin(u*8)+.26*cos(u*19-.49*ridge);
    const summit=14.2*Math.pow(max(0,1-max(.0,ridge-1.04-facets*.4)/10.4),1.25);
    let h=3.6+2.9*smoothstep(z,98,116)+1.1*sin(x*.42+z*.27)+.59*cos(x+z*.55);
    h+=summit+facets*smoothstep(summit,0,4);
    const edge=1-smoothstep(r,.84,1.05);
    h=lerp(-1.45,h,edge);
    h=lerp(h,4.93,1-smoothstep(town(x,z),1,1.42));
    // Cut the slope under the diagonal steps from the bridge to the inns.
    const step=(x-21.46)+(z-111.91);
    const stair=max(abs(x-21.46-(z-111.91))/1.01,abs(step-2.38)/2.55);
    h=lerp(h,2.28+2.52*max(0,min(step/4.76,1)),1-smoothstep(stair,1,1.48));
    const temple=max(abs(x-39),abs(z-100.21));
    h=lerp(h,min(h,10.48),1-smoothstep(temple,1.97,3.02));
    const farBank=max(abs(x-42)/3.6,abs(z-116.7)/1.9);
    h=lerp(h,level-.15,1-smoothstep(farBank,.9,1.55));
    const water=lake(x,z);
    h=lerp(h,level-.99+.87*smoothstep(water,.66,1.16),1-smoothstep(water,1.4,1.84));
    const road=near(x,z);
    return lerp(h,road.y-.16,smoothstep(x,17,18.7)*(1-smoothstep(road.distance,1.48,2.93)));
  }
  const positions=[],faces=[],colors=[],tint=new Color();
  const pale=new Color('#c2ca81'),dark=new Color('#39745f'),cliff=new Color('#807468'),
    snow=new Color('#f3f5ec'),strand=new Color('#e5c38e');
  const nx=106,nz=107;
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=15+i*.4,z=86+j*.4,y=top(x,z);
    positions.push(x,y,z);
    const shade=.46+.28*sin(.64*x+.42*z)+.17*cos(z*.93-x*.44)+.08*cos(x*2.32+z*2.77);
    const steep=Math.max(abs(y-(positions.at(-5)??y)),abs(y-(positions.at(-3*(nx+1)-2)??y)));
    tint.copy(dark).lerp(pale,shade*.86).lerp(cliff,smoothstep(steep,.16,.7)*.72)
      .lerp(strand,1-smoothstep(y,.0,1.2)).lerp(snow,smoothstep(y+shade*3,10.5,12.3));
    colors.push(tint.r,tint.g,tint.b);
    if(i*j){
      const n=j*(nx+1)+i;
      if(y>-.95||positions[(n-nx-2)*3+1]>-.95||
        positions[(n-1)*3+1]>-.95||positions[(n-nx-1)*3+1]>-.95)
        faces.push(n-nx-2,n-1,n,n-nx-2,n,n-nx-1);
    }
  }
  surface(group,'hakone-ridge',positions,colors,faces);
  return {top,lake,town,near};
}

function roadway(group,art,course,loop){
  const {stamp,box,between}=art;
  const path=course.slice();
  if(!loop)path.push(path.at(-1).clone().add(new Vector3(2.6,0,0)));
  const sides=path.map((p,i)=>hillSide(path,i));
  const positions=[],colors=[],faces=[];
  const junction=path.map(p=>loop?p.z<118.23:p.x>31&&p.x<41.7&&p.z>115);
  const offset=(i,w,y=0)=>{
    const p=path[i].clone().addScaledVector(sides[i],w);
    p.y+=y+(loop?-.016:0);
    return p;
  };
  function strip(l,r,low,high,color,test=null){
    const tint=new Color(color);
    for(let i=0;i<path.length;i++){
      const a=offset(i,l,typeof low==='function'?low(i):low);
      const b=offset(i,r,high),n=positions.length/3;
      positions.push(a.x,a.y,a.z,b.x,b.y,b.z);
      colors.push(tint.r,tint.g,tint.b,tint.r,tint.g,tint.b);
      if(i&&(!test||test(i)))faces.push(n-2,n,n+1,n-2,n+1,n-1);
    }
  }
  const w=loop?.97:hillHalfWidth;
  const lamps=[];
  strip(-w,0,0,0,loop?'#ad7761':'#646e71');
  strip(0,w,0,0,loop?'#ad7761':'#646e71');
  const deck=positions.length;
  strip(-.023,.023,.006,.006,'#ffd483',i=>!loop&&i%5<3);
  for(const sign of [1,-1]){
    const edge=w*sign,inside=(w-.136)*sign;
    const keep=i=>!(junction[i]&&(loop||sign===-1));
    strip(edge,edge,i=>path[i].x<18?-.32:-.92,-.16,'#7b695d');
    strip(edge,edge,-.16,.004,'#cdc7b3');
    strip(inside,edge,.008,.008,'#cabda7',keep);
    strip(inside,.059*sign+inside,.011,.011,'#fff3dd',keep);
    // A light, open railing leaves runners visible. The crossover between
    // the optional loop and the sprint straight has no barrier or kerb.
    let prev;
    for(let i=0;i<path.length;i+=3){
      const p=path[i],bridge=p.x<18.8;
      if(!keep(i)||i===0||p.x<2.2||(loop&&sign===1&&(p.x<33||p.x>39))
        ||(!loop&&!bridge&&(sign<0&&p.x>32||p.z>115||i>96&&i<139))) {
        prev=null;continue;
      }
      const q=offset(i,edge-.046*sign),col=bridge?lacquer:'#614936';
      const pole=bridge?.605:.41;
      box(q.x,q.y+pole/2,q.z,.091,pole,.091,col);
      const next=q.clone().addScaledVector(up,pole-.065);
      if(prev){
        between(prev,next,.079,bridge?lacquer:wood);
        if(bridge)between(prev.clone().addScaledVector(up,-.28),next.clone().addScaledVector(up,-.28),.047,wood);
      }
      prev=next;
      if(bridge||i%12===0)box(q.x,q.y+pole,q.z,.12,.08,.12,gilt);
      if(i%12===0){
        const v=offset(i,edge+.085*sign);
        lamps.push(v);
        box(v.x,v.y+.36,v.z,.107,.85,.107,ink);
        box(v.x,v.y+.88,v.z,.173,.24,.173,'#ffe495',0,0,0,true);
        box(v.x,v.y+1.01,v.z,.244,.065,.244,ink);
      }
    }
  }
  if(!loop){
    for(let i=11;i<56;i+=11){
      const p=path[i],angle=-Math.atan2(sides[i].x,-sides[i].z);
      box(p.x,p.y-1.76,p.z,.54,3,.62,rock,angle);
      box(p.x,p.y-.45,p.z,.67,.42,2.22,wood,angle);
      for(const sign of [-1,1]){
        const a=offset(i,sign*.98,-.45);
        between(a,new Vector3(p.x,p.y-1.4,p.z),.2,wood);
      }
    }
    // Finish stripe and a second chalk mark one runner's stride behind.
    const p=course.at(-1);
    for(let i=0;i<2;i++)for(let j=0;j<12;j++)
      box(p.x+i*.145-.07,p.y+.014,p.z+(j-5.5)*.145,.145,.012,.145,(j+i)%2?plaster:ink);
  }
  // Bake two small colour buffers for the pavement instead of placing a
  // real-time point light and shadow map at every wayside lantern.
  const mesh=surface(group,loop?'hakone-lap':'hakone-road',positions,colors,faces,true);
  const paint=mesh.geometry.getAttribute('color');
  const day=paint.array.slice(0,deck),evening=day.slice();
  for(let i=0;i<deck;i+=3){
    let brightness=0;
    for(const lamp of lamps){
      const d2=(lamp.x-positions[i])**2+(lamp.z-positions[i+2])**2;
      brightness+=max(0,1-d2/3.28)**3;
    }
    evening[i]+=brightness*1.61;
    evening[i+1]+=brightness*.66;
    evening[i+2]+=brightness*.22;
  }
  return on=>{
    paint.array.set(on?evening:day);
    paint.needsUpdate=true;
  };
}

function lantern(art,x,y,z,scale=1){
  art.stamp('paper',x,y,z,.26*scale,.34*scale,.26*scale,'#e34d20',0,0,0,true);
  for(const d of [-1,1])art.box(x,y+scale*d*.182,z,.16*scale,.05*scale,.16*scale,ink);
}

function torii(art,x,y,z,s){
  const {box,stamp}=art;
  for(const sign of [-1,1]){
    stamp('post',x+sign*1.33*s,y+1.61*s,z,.28*s,3.4*s,.28*s,lacquer,0,0,sign*.052);
    stamp('post',x+sign*1.4*s,y+.11*s,z,.41*s,.61*s,.41*s,ink);
    box(x+sign*1.235*s,y+3.17*s,z,.48*s,.16*s,.48*s,gilt);
  }
  box(x,y+2.57*s,z,3.78*s,.22*s,.23*s,lacquer);
  box(x,y+3.31*s,z,4.24*s,.27*s,.39*s,lacquer);
  box(x,y+3.52*s,z,4.48*s,.17*s,.53*s,ink);
  for(const sign of [-1,1]){
    box(x+2.38*s*sign,y+3.56*s,z,.50*s,.15*s,.53*s,ink,0,0,sign*.21);
    box(x+2.24*s*sign,y+3.36*s,z,.40*s,.23*s,.36*s,lacquer,0,0,sign*.21);
  }
  box(x,y+2.96*s,z,.42*s,.68*s,.29*s,gilt);
  box(x,y+2.96*s,z,.34*s,.60*s,.32*s,ink);
}
function lakeside(art,level,group){
  const y=level-.37;
  const ring=[],colors=[],faces=[];
  const water=new Color('#278fad'),rim=new Color('#87dacf');
  ring.push(36.15,y,120.55);colors.push(water.r,water.g,water.b);
  for(let i=0;i<42;i++){
    const a=2*PI*i/42;
    ring.push(36.15+3.58*cos(a),y,120.55+2.42*sin(a));
    colors.push(rim.r,rim.g,rim.b);
    faces.push(0,1+(i+1)%42,1+i);
  }
  const lake=surface(group,'hakone-lake',ring,colors,faces);
  lake.material.roughness=.25;
  lake.material.emissive.set('#0d4347').multiplyScalar(.26);
  torii(art,36.04,y,120.18,.76);
  for(let i=0;i<20;i++){
    const x=36.15+2.31*sin(i*19),z=120.54+1.18*cos(i*47);
    art.box(x,y+.012,z,.17+.2*sin(i*.5)**2,.012,.029,i%2?'#a4e3dd':'#4db3c2',.05);
  }
}

// Rows of narrow inns face a stone lane. Individual balcony rails, paper
// screens and split noren give the façades a different rhythm from the roofs.
function inn(art,x,y,z,w,h,shutters,roof){
  const {box}=art,d=1.85;
  box(x,y+.16,z,w+.12,.32,d+.17,rock);
  box(x,y+h*.5+.1,z,w,h-.14,d,plaster);
  box(x,y+h+.063,z,w+.14,.17,d+.13,cedar);
  for(const sign of [1,-1]){
    box(x+sign*(w/2-.07),y+h*.5,z,.095,h,d+.056,wood);
    box(x,y+h+.32,z+sign*.55,w+.4,.136,1.32,roof,0,sign*.46);
    box(x,y+h+.075,z+sign*1.135,w+.53,.126,.128,ink);
    for(let col=-1;col<=1;col++){
      box(x+sign*(w/2+.02),y+h*.66,z+col*.36,.063,.61,.27,cedar);
    }
  }
  box(x,y+h+.635,z,w+.5,.16,.2,ink);
  for(let i=0;i<6;i++)box(x+(i-2.5)*w/6,y+h+.36,z+.53,.056,.11,1.24,roof,0,.46);
  const face=z+d*.5;
  box(x,y+.63,face,w-.14,1,.08,wood);
  box(x,y+.58,face+.06,.65,1.01,.08,cedar);
  for(let n=0;n<3;n++)box(x+(n-1)*.272,y+.935,face+.15,.255,.433,.044,shutters);
  box(x,y+1.18,face+.13,w+.15,.093,.61,roof,0,.16);
  const upper=(h+1.2)/2;
  box(x,y+upper,face,w-.32,h-1.44,.07,'#f6bf77',0,0,0,true);
  for(let i=0;i<7;i++)box(x+(i-3)*(w-.29)/6,y+upper,face+.07,.043,h-1.33,.085,wood);
  box(x,y+upper-.11,face+.085,w-.25,.053,.09,wood);
  for(let i=0;i<8;i++)box(x+(i-3.5)*w/8,y+1.43,face+.355,.045,.35,.055,wood);
  box(x,y+1.62,face+.36,w,.06,.065,cedar);
  lantern(art,x-w*.33,y+.83,face+.253,.8);
  lantern(art,x+w*.33,y+.83,face+.253,.8);
}

function village(art){
  const {box,stamp}=art;
  const y=5;
  box(26.9,y-.41,114.26,6.63,.81,7.04,'#9b8973');
  for(let n=0;n<11;n++)
    box(26.95,y+.01,113.49+n*.36,6.42,.06,.34,n%2?'#bbac96':'#c6b49c');
  for(const [i,color] of ['#2d6872','#be3c28','#475585'].entries())
    inn(art,24.79+2.13*i,y,111.93,1.99,2.26+(i===1?.41:0),color,['#34464f','#754332','#345956'][i]);
  inn(art,24.95,y,115.83,2.16,2.28,'#9a4241','#305459');
  box(24.9,y+.052,117.16,2.01,.106,.5,plaster);
  // Outdoor plunge bath with natural stone surround, a reed fence and spout.
  const x=28.09,z=115.78;
  stamp('post',x,y+.12,z,2.94,.24,2.55,'#78c4bd');
  for(let i=0;i<19;i++){
    const a=i/19*2*PI;
    stamp('pebble',x+1.34*cos(a),y+.23,z+1.12*sin(a),.64,.48+.16*cos(i*112),.6,
      i%2?'#695d56':'#80786d',a);
  }
  for(let i=0;i<17;i++)box(x+(i-8)*.17,y+.46,z-1.3,.139,.95,.085,'#975f37');
  box(x,y+.86,z-1.3,2.92,.108,.135,cedar);
  box(x+1.24,y+.38,z,.18,.87,.17,wood);
  box(x+.99,y+.76,z,.76,.16,.18,wood);
  box(x+.69,y+.5,z,.117,.5,.099,'#aedecd');
  for(let j=0;j<8;j++)box(x+(j%3-1)*.42,y+.25,z+cos(j*38)*.63,.23,.021,.044,'#acdcd3');
  for(let i=0;i<17;i++){
    const u=i/16,x=21.46+2.38*u,z=111.91+2.38*u;
    box(x,y-2.49*(1-u)-.39,z,1.2,.78,.215,i%2?rock:'#948675',PI/4);
    if(i%4===0)for(const d of [-.37,.37])
      box(x+d,y-2.49*(1-u)+.21,z-d,.063,.43,.063,wood);
  }
  for(const d of [-.37,.37])art.between(
    new Vector3(21.46+d,2.93,111.91-d),new Vector3(23.84+d,5.42,114.29-d),.08,wood);
  for(let i=0;i<5;i++){
    const q=24.16+1.34*i;
    box(q,y+.83,117.55,.074,1.67,.074,cedar);
    lantern(art,q,y+1.78,117.55,.94);
  }
}

function mountainTemple(art,x,z,base){
  const {box,stamp}=art;
  // Dry stone terraces and the open veranda supporting the mountain pagoda.
  for(let i=0;i<8;i++)
    box(x,base-.93-.66*i,z,3.08+i*.11,.69,3.11+i*.11,i%2?'#7c725b':'#8a8374');
  box(x,base-.58,z,3.33,.17,3.32,rock);
  box(x,base+.17,z,3.73,.27,3.56,'#c6aa88');
  for(const a of [-1,1]){
    for(let i=-2;i<=2;i++){
      box(x+i*.747,base-.18,z+1.49*a,.14,.75,.14,wood);
      box(x+1.49*a,base-.18,z+i*.747,.14,.75,.14,wood);
      box(x+i*.837,base+.46,z+1.67*a,.082,.33,.082,lacquer);
      box(x+1.67*a,base+.46,z+i*.837,.082,.33,.082,lacquer);
    }
    box(x,base+.61,z+1.67*a,3.52,.083,.094,lacquer);
    box(x+1.67*a,base+.61,z,.094,.083,3.52,lacquer);
    for(const b of [-1,1])lantern(art,x+1.67*a,base+.76,z+1.67*b,.63);
  }
  for(let i=0;i<3;i++){
    const level=base+.31+i*1.3,w=2.12-i*.27;
    box(x,level+.53,z,w,1.2,w,lacquer);
    for(const s of [-1,1]){
      box(x,level+.55,z+w*.5*s,w*.63,.61,.075,'#efbd76',0,0,0,true);
      box(x+w*.5*s,level+.55,z,.075,.61,w*.63,'#efbd76',0,0,0,true);
      for(let j=-1;j<=1;j++){
        box(x+w*.52*s,level+.55,z+j*.38,.08,.7,.077,cedar);
        box(x+j*.38,level+.55,z+w*.52*s,.077,.7,.08,cedar);
      }
    }
    box(x,level+.94,z,w+.67,.15,w+.67,wood);
    box(x,level+1.055,z,w+1.1,.17,w+1.1,ink);
    stamp('crown',x,level+1.45,z,(w+1.04)*1.42,.81,(w+1.04)*1.42,'#315451',PI/4);
    for(const a of [-1,1])for(const b of [-1,1])
      box(x+a*(w*.5+.47),level+1.16,z+b*(w*.5+.47),.17,.24,.17,gilt);
  }
  stamp('post',x,base+4.93,z,.091,1.28,.091,cedar);
  for(let i=0;i<4;i++)stamp('post',x,base+4.8+i*.19,z,.45-.071*i,.11,.45-.071*i,gilt);
}

function finishGate(group,art,end){
  const {x,y,z}=end,{box}=art;
  box(x+1,y-.245,z,4,.48,3.11,'#bdac99');
  const w=1.39;
  for(const sign of [-1,1]){
    box(x,y+1.22,z+sign*w,.195,2.42,.2,lacquer);
    box(x,y+.15,z+sign*w,.41,.32,.43,ink);
    for(const dx of [-.24,.24])lantern(art,x+dx,y+1.92,z+sign*w,.73);
  }
  box(x,y+2.36,z,.29,.5,3.26,plaster);
  box(x,y+2.68,z,.56,.15,3.78,ink);
  box(x,y+2.77,z,.24,.08,3.88,gilt);
  if(typeof document!=='undefined'){
    const canvas=document.createElement('canvas');
    canvas.width=768;canvas.height=114;
    const ctx=canvas.getContext('2d');
    ctx.fillStyle=plaster;ctx.fillRect(0,0,768,114);
    ctx.textAlign='center';ctx.textBaseline='middle';
    ctx.fillStyle=ink;ctx.font='bold 73px serif';
    ctx.fillText('箱 根  ・  芦 ノ 湖',384,61,498);
    ctx.fillStyle=lacquer;
    for(const side of [-1,1]){
      ctx.beginPath();ctx.arc(384+side*312,57,24,0,2*PI);ctx.fill();
    }
    const texture=new CanvasTexture(canvas);texture.colorSpace=SRGBColorSpace;
    const plaque=new Mesh(new PlaneGeometry(3.13,.465),new MeshBasicMaterial({map:texture}));
    plaque.name='hakone-sign';
    plaque.position.set(x-.148,y+2.36,z);plaque.rotation.y=-PI/2;
    group.add(plaque);
    const rear=plaque.clone();
    rear.rotation.y=PI/2;rear.position.x=x+.148;
    group.add(rear);
  }
}

function cedarGrove(art,relief){
  const {near,top,town,lake}=relief;
  let seed=227;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const trees=[];
  for(let i=0;i<1900&&trees.length<162;i++){
    const x=17+38*rnd(),z=90+37*rnd(),h=top(x,z),d=near(x,z).distance;
    if(d<1.73||town(x,z)<1.16||lake(x,z)<1.97||h<.9||h>12.3
      ||(x>39&&x<46&&abs(z-116.7)<2.1)||(x>21&&x<25&&abs(z-115.6)<1.3)
      ||(x<24.6&&abs(x-21.46-(z-111.91))<1.73)||hypot(x-39,z-100.21)<3||trees.some(p=>hypot(p.x-x,p.z-z)<1.13))continue;
    const height=1.55+1.8*rnd(),width=min(1.48,2*(d-1.11),height*.43);
    trees.push({x,z});
    const warm=rnd()<.105;
    art.box(x,h+.19,z,.153,1.64,.14,wood);
    for(let j=0;j<3;j++){
      const w=width*(1-.207*j),y=h+height*(.445+.205*j);
      const color=warm?['#963627','#c24b27','#e77e32'][j]:['#184a43',pine,'#36705c'][j];
      art.stamp('crown',x,y,z,w,.51*height,w,color,rnd()*PI);
      if(j===2&&h>7.4)art.stamp('crown',x,y+height*.18,z,w*.43,.22*height,.43*w,'#f7f6ef');
    }
  }
  // Small groups of stone outcrops and evergreen undergrowth break up the
  // steep outer banks without covering the turning points of the course.
  for(let i=0;i<53;i++){
    const a=rnd()*2*PI,dx=cos(a),dz=sin(a);
    const x=36+dx*(14.8+2*rnd()),z=108+dz*(16.45+2*rnd());
    const h=top(x,z);
    if(h<.52||h>8.6||near(x,z).distance<2.92||town(x,z)<1.26||x<24&&z<117)continue;
    for(let j=0;j<4;j++){
      const u=(j-1.5)*.56,x1=x-dz*u,z1=z+dx*u,y1=top(x1,z1);
      const w=.94+rnd()*.86;
      art.stamp('pebble',x1,y1-.56,z1,w,1.68+rnd(),w*.91,i%2?'#74665c':'#867162',a,.16);
      if(j%2)art.stamp('pebble',x1,y1+.22,z1,w*.9,.95,w*.9,i%2?'#527554':'#396858',a);
    }
  }
  for(let i=0;i<660;i++){
    const a=rnd()*2*PI,x=36+cos(a)*(16.78+3*rnd()),z=108+sin(a)*(18.25+2*rnd());
    const y=top(x,z);
    if(y<-.55||y>1.9||near(x,z).distance<1.9)continue;
    const w=.65+1.16*rnd();
    art.stamp('pebble',x,y-.09,z,w,.49*w,.85*w,i%3?'#776951':'#887961',a,.21*rnd(),.15);
  }
}

export function buildHakone(){
  const group=new Group(),course=hillCourse(),lap=lakeLoop(),art=workshop(group);
  group.name='ekiden-hakone';
  const relief=landscape(group,course,lap);
  const roadLights=roadway(group,art,course,false);
  const lakeLights=roadway(group,art,lap,true);
  village(art);
  mountainTemple(art,39,100.21,relief.top(39,100.21)+.52);
  lakeside(art,lap[0].y,group);
  finishGate(group,art,course.at(-1));
  cedarGrove(art,relief);
  art.finish();
  const night=on=>{
    roadLights(on);
    lakeLights(on);
    for(const {kind,mat} of art.ember){
      const beam=kind==='beam';
      mat.emissive.set(on?(beam?'#ffaf61':'#ff7633'):'#381c0c').multiplyScalar(on?(beam?1.93:1.53):.24);
    }
  };
  night(false);
  group.userData.setNight=night;
  group.userData.dispose=()=>{
    const owned=new Set();
    group.traverse(m=>{
      if(!m.isMesh)return;
      if(m.isInstancedMesh)owned.add(m);
      owned.add(m.geometry);owned.add(m.material);
      if(m.material.map)owned.add(m.material.map);
    });
    group.removeFromParent();
    group.clear();
    for(const resource of owned)resource.dispose();
    art.ember.length=0;
  };
  return group;
}
