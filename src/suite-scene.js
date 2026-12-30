import {
  AdditiveBlending,BoxGeometry,Color,DataTexture,Group,InstancedMesh,LinearFilter,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,Object3D,PlaneGeometry,PointLight
} from 'three';
import {furnishingById,palettes} from './furnishings.js';
import {furnitureModel,disposeFurniture,setFurnitureState} from './furniture-models.js';
import {roomSize,roomY,placementBounds} from './suite-layout.js';
import {suiteRoutine} from './suite-routine.js';

const half=Math.PI*.5,slate='#213047',ivory='#fff7df';
const mix=(a,b,t)=>new Color(a).lerp(new Color(b),t);
const signs=[-1,1];

// One draw call per architectural layer, including all the inlay and end grain.
// Layers that turn away from the viewer can disappear with their wall art.
function joinery(){
  const parts=[];
  function panel(x,y,z,w,h,d,paint,yaw=0,roll=0){
    parts.push([x,y,z,w,h,d,paint,yaw,roll]);
  }
  function finish(parent,name,unlit=false){
    const material=unlit?new MeshBasicMaterial({toneMapped:false}):new MeshStandardMaterial({roughness:.76});
    const mesh=new InstancedMesh(new BoxGeometry(1,1,1),material,parts.length);
    const m=new Object3D(),color=new Color();
    parts.forEach(([x,y,z,w,h,d,tint,yaw,roll],i)=>{
      m.position.set(x,y,z);m.rotation.set(0,yaw,roll,'YXZ');m.scale.set(w,h,d);m.updateMatrix();
      mesh.setMatrixAt(i,m.matrix);mesh.setColorAt(i,color.set(tint));
    });
    mesh.name=name;mesh.receiveShadow=true;
    parent.add(mesh);
    parts.length=0;
    return mesh;
  }
  return {panel,finish};
}

function parquet(group,palette){
  const {panel,finish}=joinery();
  const {floor,wood,accent,id}=palette;
  const trim=mix(wood,slate,.52);
  panel(0,-.155,0,10.52,.18,5.77,trim);
  panel(0,-.076,0,10.48,.081,5.72,wood);
  panel(0,-.041,0,10.4,.048,5.65,mix(floor,slate,.37));
  panel(0,-.138,2.89,10.33,.02,.008,mix(wood,ivory,.6));
  // Staggered longboards, rush mats or ceramic tiles. All three share the
  // same zero-height walking plane and flush threshold.
  const tatami=id==='tatami',tiles=['taiwan','luxe','loft','gaming','pastel'].includes(id);
  const rows=tatami?4:tiles?(id==='taiwan'?9:6):18;
  const step=5.65/rows;
  for(let i=0;i<rows;i++){
    const z=(i+.5)*step-2.825;
    const count=tatami?4:tiles?Math.round(10.4/step):5;
    const run=10.4/count,shift=tiles||tatami?0:(i%3)*run/3;
    for(let j=0;j<=count;j++){
      const l=Math.max(j*run-shift,0),r=Math.min((j+1)*run-shift,10.4);
      const w=r-l;
      if(w<.02)continue;
      const x=(l+r)*.5-5.2;
      const v=(13*i+7*j)%9-4;
      panel(x,-.009,z,w-.008,.018,step-.009,mix(floor,v<0?slate:ivory,.022*Math.abs(v)));
      if(tatami){
        for(const side of signs)panel(x,.001,z+side*(step*.5-.025),w-.01,.001,.037,accent);
        for(let s=1;s<29;s++)panel(x,.001,z+step*(s/29-.50),w-.01,.001,.012,mix(floor,slate,.095));
      }else if(id==='taiwan'){
        const jewel=mix(accent,ivory,(i+j)%2?.22:.43);
        panel(x,.001,z,.16,.001,.16,jewel,Math.PI/4);
        for(const a of signs)for(const b of signs)panel(x+.20*a,.001,z+.205*b,.095,.001,.095,ivory,Math.PI/4);
      }else if(tiles){
        if(id==='luxe')panel(x,.001,z,.046,.001,.046,'#bd944a',Math.PI/4);
        if(id==='pastel'&&(i+j)%2===0)panel(x,.001,z,w-.04,.001,step-.04,mix(floor,accent,.14));
        if(id==='gaming'&&(i===0||j===0||j===count-1))panel(x,.001,z,w*.5,.001,.029,accent);
      }else{
        const tone=mix(floor,wood,.28);
        panel(x+v*w/40,.001,z-.05,.61*w,.001,.011,tone);
        panel(x-v*w/45,.001,z+.074,.28*w,.001,.008,tone);
      }
    }
  }
  for(const sign of signs)panel(sign*2.95,.027,2.78,4.46,.055,.098,wood);
  finish(group,'suite-joinery');
}

// Bake soft contact ramps into a small, shared floor overlay. Avoid enabling
// costly real-time shadow maps for every ceiling and table light.
function contact(room,group){
  const W=320,H=176,pixels=new Uint8Array(W*H*4);
  const ink=new Color('#322331');
  for(let i=0;i<W;i++)for(let j=0;j<H;j++){
    const k=4*(j*W+i),edge=Math.min(i,W-1-i,j);
    pixels[k]=ink.r*255;pixels[k+1]=ink.g*255;pixels[k+2]=ink.b*255;
    pixels[k+3]=95*Math.exp(-edge*.24);
  }
  for(const p of room.items){
    const f=furnishingById.get(p.id);
    if(p.on!==undefined||!['floor','either'].includes(f.mount))continue;
    const {w,d}=placementBounds(p),x=(p.x/10.4+.5)*W,z=(p.z/5.65+.5)*H;
    const a=w*W/20.8,b=d*H/11.3;
    for(let i=Math.max(0,Math.floor(x-a-8));i<Math.min(W,x+a+8);i++){
      for(let j=Math.max(0,Math.floor(z-b-8));j<Math.min(H,z+b+8);j++){
        const k=4*(j*W+i)+3,u=Math.max(0,Math.abs(i+.5-x)-a+2),v=Math.max(0,Math.abs(j+.5-z)-b+2);
        pixels[k]=Math.max(pixels[k],81*Math.exp(-(u*u+v*v)/34));
      }
    }
  }
  const map=new DataTexture(pixels,W,H);
  map.flipY=true;
  map.minFilter=map.magFilter=LinearFilter;map.needsUpdate=true;
  const mat=new MeshBasicMaterial({map,transparent:true,depthWrite:false});
  const mesh=new Mesh(new PlaneGeometry(...roomSize),mat);
  mesh.name='suite-contact';mesh.rotation.x=-half;mesh.position.y=.003;group.add(mesh);
}

function shell(group,palette){
  const {wood,wall,accent,id}=palette;
  const trim=mix(wood,slate,.46),rail=id==='luxe'?'#d0a563':wood;
  const walls=[];
  const part=(name,x,z)=>{
    const layer=new Group();layer.name='cutaway-'+name;group.add(layer);
    walls.push({group:layer,x,z});return layer;
  };
  const rear=part('back',0,-1);
  const {panel,finish}=joinery();
  panel(0,1.41,-2.831,10.46,2.88,.16,wall);
  panel(0,.103,-2.72,10.36,.206,.068,trim);
  panel(0,2.845,-2.821,10.6,.12,.24,rail);
  panel(0,2.716,-2.73,10.4,.065,.054,trim);
  if(id==='loft'){
    for(let i=0;i<15;i++)for(let j=0;j<20;j++){
      const x=-4.96+(j+(i%2)*.5)*.505;
      if(Math.abs(x)<1.15)continue;
      panel(x,.255+i*.165,-2.739,.486,.145,.021,mix(wall,slate,((j*3+i*2)%5)*.046));
    }
  }else{
    for(let i=0;i<19;i++){
      const x=-4.985+i*.55;
      if(Math.abs(x)<1.12)continue;
      if(id==='muji'||id==='forest'||id==='tatami'){
        for(let j=0;j<3;j++)panel(x+.145*j,1.43,-2.74,.025,2.62,.018,mix(wall,wood,.39));
      }else if(id==='luxe'||id==='cream'||id==='pastel'){
        panel(x,1.53,-2.729,.029,2.02,.026,mix(wall,trim,.17));
        for(const y of [.5,2.55])panel(x+.25,y,-2.726,.52,.03,.035,mix(wall,trim,.17));
      }
    }
    panel(0,.47,-2.731,10.39,.58,.029,mix(wall,accent,id==='coast'?.55:.29));
    panel(0,.777,-2.71,10.4,.058,.07,wood);
  }
  for(const s of signs){
    panel(s*5.155,1.41,-2.73,.12,2.83,.14,trim);
    panel(s*1.136,1.77,-2.697,.092,1.61,.111,wood);
    panel(0,1.77+s*.814,-2.682,2.36,.078,.173,wood);
  }
  // A tiny diorama behind the window, with a different silhouette after dark.
  panel(0,.97,-2.622,2.53,.074,.248,rail);
  panel(0,2.66,-2.57,2.79,.037,.055,trim);
  for(const x of [-.382,.382])panel(x,1.78,-2.623,.044,1.55,.033,trim);
  for(const y of id==='tatami'?[1.34,1.79,2.24]:[2.12])panel(0,y,-2.626,2.18,.032,.034,trim);
  finish(rear,'suite-back');
  panel(0,1.77,-2.745,2.22,1.60,.012,'#9fd4ed');
  panel(0,1.35,-2.72,2.21,.76,.012,'#9ac6bd');
  for(let i=0;i<11;i++){
    const h=.23+(i*7%11)*.055;
    panel(-1+i*.20,1+h/2,-2.695,.196,h,.014,i%2?'#74a1a0':'#56777b');
  }
  panel(.6,2.34,-2.68,.176,.176,.022,'#fff9c5',0,Math.PI/4);
  const sky=finish(rear,'suite-sun',true);
  for(let i=0;i<11;i++)for(let j=0;j<1+(i%3);j++){
    panel(-1+i*.2,1.09+j*.061,-2.667,.039,.041,.012,ivory);
  }
  const stars=finish(rear,'suite-city-lights',true);
  const curtains=[];
  for(const s of signs){
    const curtain=new Group();rear.add(curtain);curtains.push(curtain);
    curtain.position.set(s*1.32,2.62,-2.54);
    for(let i=0;i<11;i++){
      const tint=mix(palette.curtain,slate,.09+.09*Math.sin(i*3.5));
      panel(-s*(i+.5)*.122,-.834,.013*(i%2),.128,1.66,.065,tint);
    }
    panel(-s*.67,-1.619,.052,1.34,.07,.026,accent);
    finish(curtain,'suite-drape');
    const side=part(s===-1?'left':'right',s,0),x=5.205*s;
    panel(x,1.39,0,.16,2.8,5.55,wall);
    panel(x-.093*s,.10,0,.045,.20,5.53,trim);
    panel(x,2.804,0,.21,.108,5.61,rail);
    panel(x,1.40,2.755,.186,2.82,.140,wood);
    panel(x-.095*s,.46,0,.03,.56,5.45,mix(wall,accent,.22));
    panel(x-.11*s,.76,0,.036,.048,5.46,wood);
    for(let j=0;j<9;j++)panel(x-.093*s,1.81,j*.589-2.445,.016,1.92,.023,mix(wall,trim,.14));
    finish(side,'suite-side');
  }
  return {walls,sky,stars,curtains};
}

// Each lamp paints a local halo, a pool on the floor and, if close enough,
// reflected light on the wall. One transparent batch is sufficient even
// with dozens of lamps. The shared physical fill keeps light-count constant.
function spillLight(group,room,lamps){
  if(!lamps.length)return ()=>{};
  const pixels=new Uint8Array(64*64*4);
  for(let row=0;row<64;row++)for(let col=0;col<64;col++){
    const d=Math.hypot(row-31.5,col-31.5)/31.5,i=4*(row*64+col);
    pixels[i]=pixels[i+1]=pixels[i+2]=255;
    pixels[i+3]=255*Math.max(0,1-d*d)**4;
  }
  const map=new DataTexture(pixels,64,64);
  map.minFilter=map.magFilter=LinearFilter;map.needsUpdate=true;
  const material=new MeshBasicMaterial({
    map,blending:AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false
  });
  const pools=new InstancedMesh(new PlaneGeometry(1,1),material,lamps.length*3);
  pools.name='lamp-spill';pools.frustumCulled=false;pools.renderOrder=2;
  pools.raycast=()=>{};
  group.add(pools);
  const temp=new Object3D();
  const color=mix(room.light,'#ffc476',room.theme==='gaming'?.12:.52);
  const tint=new Color();
  function patch(x,y,z,w,h,pitch,strength){
    temp.position.set(x,y,z);
    temp.rotation.set(pitch,0,0);
    temp.scale.set(w,h,1);temp.updateMatrix();
    pools.setMatrixAt(pools.count,temp.matrix);
    pools.setColorAt(pools.count++,tint.copy(color).multiplyScalar(strength));
  }
  return (night,overrides)=>{
    pools.count=0;
    for(const i of lamps){
      if(!(overrides.get(i)??night>.38))continue;
      const p=room.items[i],f=furnishingById.get(p.id);
      const y=roomY(room,i)+f.h*(f.mount==='ceiling'?.3:f.variant===4?.52:.73);
      const radius=Math.min(1.65,.64+f.h);
      patch(p.x,y,p.z+f.d*.48,radius,radius,-.47,.56);
      const diameter=Math.min(1.97+y*.37,2*(5.16-Math.abs(p.x)));
      patch(p.x,.033,Math.max(-1.86,Math.min(1.86,p.z)),diameter,1.94,-half,.26);
      if(p.z< -1.68)patch(p.x,y,-2.655,radius*1.6,radius*2.24,0,.42);
    }
    pools.visible=!!pools.count;
    pools.instanceMatrix.needsUpdate=true;
    if(pools.instanceColor)pools.instanceColor.needsUpdate=true;
    material.opacity=room.brightness/100*(.36+.64*night);
  };
}

export function buildSuite(room){
  const group=new Group();
  group.name='resident-suite';
  const palette={...palettes.find(p=>p.id===room.theme),wall:room.wall,floor:room.floor,curtain:room.curtain};
  parquet(group,palette);
  contact(room,group);
  const {walls,sky,stars,curtains}=shell(group,palette);
  const items=room.items.map((p,i)=>{
    const f=furnishingById.get(p.id),g=furnitureModel(f,palette,p.color);
    g.userData.itemIndex=i;
    g.position.set(p.x,roomY(room,i),p.z);
    g.rotation.y=p.r*half;
    const parent=f.mount==='wall'?walls[p.r===1?1:p.r===3?2:0].group:group;
    parent.add(g);
    return g;
  });
  const light=new PointLight(room.light,0,9,1.65);
  light.position.set(.1,2.58,.36);group.add(light);
  const lamps=[],shades=[];
  room.items.forEach((p,i)=>{
    const f=furnishingById.get(p.id);
    if(f.action==='light')lamps.push(i);
    if(f.action==='curtain'){
      shades.push(i);
      if(!p.r&&Math.abs(p.x)<1.1)curtains.forEach(c=>{c.visible=false;});
    }
  });
  const computer=room.items.findIndex(p=>{
    const f=furnishingById.get(p.id);
    return f.category==='appliance'&&f.action==='computer';
  });
  // A desk screen or folded duvet changes only on a transition, not on every
  // frame. Manual interactions in the visitor/editor do not run this routine.
  let inUse=-1;
  function showActivity(activity){
    const i=activity?.action==='computer'?computer:activity?.action==='sleep'?activity.index:-1;
    if(i===inUse)return;
    if(inUse>=0)setFurnitureState(items[inUse],false);
    if(i>=0)setFurnitureState(items[i],true);
    inUse=i;
  }
  const overrides=new Map(),spill=spillLight(group,room,lamps);
  let night=-1,opened=true,disposed=false;
  function update(){
    sky.material.color.set('#ffffff').lerp(new Color('#29336c'),night);
    stars.visible=night>.33;
    let active=0;
    for(const id of lamps){
      const lit=overrides.get(id)??night>.38;
      if(lit)active++;
      setFurnitureState(items[id],lit);
    }
    const level=room.brightness/100;
    light.intensity=(2.7+night*8.3+Math.min(3,active)*3.7)*level;
    light.visible=light.intensity>0;
    spill(night,overrides);
    sky.material.color.lerp(new Color(room.light),.13*night);
    curtains.forEach(c=>{c.scale.x=opened?.245:1;});
    for(const i of shades)setFurnitureState(items[i],opened);
  }
  function setNight(value){
    const n=Math.max(0,Math.min(1,Number(value)||0));
    if(night!==n){night=n;update();}
  }
  function setCurtain(value){
    opened=!!value;update();
  }
  function setActive(index,on){
    if(!items[index])return;
    if(lamps.includes(index))overrides.set(index,!!on);
    if(furnishingById.get(room.items[index].id).action==='curtain')opened=!!on;
    setFurnitureState(items[index],on);update();
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    for(const item of items)disposeFurniture(item);
    group.traverse(node=>{
      if(node.isInstancedMesh)node.dispose();
      if(!node.isMesh)return;
      node.geometry.dispose();
      node.material.map?.dispose();
      node.material.dispose();
    });
    group.removeFromParent();group.clear();
  }
  setNight(0);
  Object.assign(group.userData,{items,cutWalls:walls,size:roomSize,floorHeight:0,setActive,setNight,setCurtain,dispose,
    ...suiteRoutine(room,showActivity)});
  return group;
}
