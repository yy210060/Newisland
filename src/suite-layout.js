// Shared by the editor and the save endpoint. No Three.js, browser globals,
// owner information, timers or random numbers are needed to verify a design.
import {furnishingById, palettes} from './furnishings.js';

export const roomSize=[10.4,5.65];
export const roomEntry={x:0,z:2.22};
export const maxFurnishings=48;
const X=5.125,Z=2.75,ceiling=2.85,radius=.38,eps=.001;
const dx=[0,1,0,-1],dz=[1,0,-1,0];
const rgb=s=>typeof s==='string'&&/^#[0-9a-fA-F]{6}$/.test(s);
const round=v=>Math.round(v*1000)/1000;
const meta=entry=>furnishingById.get(entry?.id);
const flat=item=>item?.mount==='either'||item?.mount==='surface';
const asFloor=(entry,f)=>entry.on===undefined&&['floor','either'].includes(f.mount);
const between=(v,min,max)=>v>=min-eps&&v<=max+eps;
const square=(p,q)=>(p.x-q.x)**2+(p.z-q.z)**2;
const wallAt=(f,r)=>r===0?-Z+f.d/2:r===1?-X+f.d/2:X-f.d/2;

export function placementBounds(entry){
  const f=meta(entry);
  if(!f)return {w:0,d:0};
  return entry.r%2?{w:f.d,d:f.w}:{w:f.w,d:f.d};
}

export function roomY(room,index){
  const p=typeof index==='number'?room.items[index]:index;
  const f=meta(p);
  if(!f)return 0;
  if(f.mount==='wall')return p.y??round(Math.min(1.43,2.75-f.h));
  if(f.mount==='ceiling')return ceiling-f.h;
  if(p.on!==undefined)return meta(room.items[p.on])?.surface??0;
  return f.mount==='rug'?.004:0;
}

function rectangle(p,f){
  const {w,d}=placementBounds(p);
  return {p,f,x1:p.x-w*.5,x2:p.x+w*.5,z1:p.z-d*.5,z2:p.z+d*.5};
}
function covers(b,x,z,margin=0){
  return x>b.x1-margin+eps&&x<b.x2+margin-eps&&z>b.z1-margin+eps&&z<b.z2+margin-eps;
}
function overlap(a,b){
  return a.x2>b.x1+eps&&a.x1<b.x2-eps&&a.z2>b.z1+eps&&a.z1<b.z2-eps;
}
function supported(a,b){
  return !!b&&b.f.surface>0&&asFloor(b.p,b.f)&&a.x1>=b.x1-eps&&a.x2<=b.x2+eps&&
    a.z1>=b.z1-eps&&a.z2<=b.z2+eps;
}

function itemBounds(room,p){
  const f=meta(p);
  if(!f||!Number.isInteger(p.r)||p.r<0||p.r>3||!Number.isFinite(p.x)||!Number.isFinite(p.z)
     ||(p.color!==undefined&&!rgb(p.color)))return 'shape';
  if(p.on!==undefined&&(!flat(f)||!Number.isInteger(p.on)))return 'support';
  if(p.y!==undefined&&(f.mount!=='wall'||!Number.isFinite(p.y)))return 'wall';
  const a=rectangle(p,f);
  a.bottom=roomY(room,p);a.top=a.bottom+f.h;
  if(a.x1<-X-eps||a.x2>X+eps||a.z1<-Z-eps||a.z2>Z+eps||a.top>ceiling+eps)return 'bounds';
  if(f.mount==='wall'){
    if(p.r===2||Math.abs((p.r?p.x:p.z)-wallAt(f,p.r))>eps||!between(a.bottom,.35,2.75-f.h))return 'wall';
    if(!p.r&&f.action!=='curtain'&&a.x1<1.22&&a.x2>-1.22&&a.top>.94)return 'wall';
  }
  if(asFloor(p,f)&&a.z2>1.54&&a.x1<.64&&a.x2>-.64)return 'entry';
  return a;
}
function conflict(a,b,n,j){
  if(!overlap(a,b))return false;
  if(a.f.mount==='rug'||b.f.mount==='rug')return a.f.mount===b.f.mount;
  if(a.p.on===j||b.p.on===n)return false;
  return a.bottom<b.top-eps&&a.top>b.bottom+eps;
}

function inspect(room){
  if(!room||!Array.isArray(room.items)||!palettes.some(p=>p.id===room.theme)||
     ![room.floor,room.wall,room.light,room.curtain].every(rgb)||
     !Number.isInteger(room.brightness)||!between(room.brightness,0,100))return 'shape';
  if(room.items.length>maxFurnishings)return 'limit';
  const bounds=[];
  for(const p of room.items){
    const a=itemBounds(room,p);
    if(typeof a==='string')return a;
    bounds.push(a);
  }
  for(let n=0;n<bounds.length;n++){
    const a=bounds[n];
    if((a.f.mount==='surface'||a.p.on!==undefined)&&!supported(a,bounds[a.p.on]))return 'support';
    for(let j=0;j<n;j++)if(conflict(a,bounds[j],n,j))return 'overlap';
  }
  return bounds;
}

function blockers(room){
  const result=[];
  for(const p of room.items){
    const f=meta(p);
    if(f&&asFloor(p,f))result.push(rectangle(p,f));
  }
  return result;
}
function open(boxes,x,z){
  return Number.isFinite(x)&&Number.isFinite(z)&&Math.abs(x)<=X-radius&&Math.abs(z)<=Z-radius&&
    !boxes.some(b=>covers(b,x,z,radius));
}
export function isRoomClear(room,x,z){
  return open(blockers(room),x,z);
}

// Test a swept square, not just the end points. A wheel or shoulder cannot
// clip a cabinet at a corner while the path is smoothed between grid cells.
function clearLine(boxes,a,b){
  const vx=b.x-a.x,vz=b.z-a.z;
  for(const box of boxes){
    const l=box.x1-radius+eps,r=box.x2+radius-eps,t=box.z1-radius+eps,k=box.z2+radius-eps;
    if(Math.max(a.x,b.x)<=l||Math.min(a.x,b.x)>=r||Math.max(a.z,b.z)<=t||Math.min(a.z,b.z)>=k)continue;
    let enter=0,leave=1;
    if(vx){
      const u=(l-a.x)/vx,v=(r-a.x)/vx;
      enter=Math.max(enter,Math.min(u,v));leave=Math.min(leave,Math.max(u,v));
    }
    if(vz){
      const u=(t-a.z)/vz,v=(k-a.z)/vz;
      enter=Math.max(enter,Math.min(u,v));leave=Math.min(leave,Math.max(u,v));
    }
    if(enter<leave)return false;
  }
  return true;
}

// Configuration-space grid. Each blocked cell already includes the visitor's
// radius. flood() runs once per layout check, shared across all destinations.
const step=.15,nx=31,nz=15,width=nx*2+1,count=width*(nz*2+1);
const cells=Array.from({length:count},(_,i)=>({x:round((i%width-nx)*step),z:round((Math.floor(i/width)-nz)*step)}));
function flood(boxes,start){
  if(!open(boxes,start.x,start.z))return null;
  const prev=new Int16Array(count).fill(-1);
  const queue=new Int16Array(count);
  let head=0,tail=0;
  for(const b of boxes){
    const x1=Math.max(0,Math.ceil((b.x1-radius+eps)/step)+nx),x2=Math.min(2*nx,Math.floor((b.x2+radius-eps)/step)+nx);
    const z1=Math.max(0,Math.ceil((b.z1-radius+eps)/step)+nz),z2=Math.min(2*nz,Math.floor((b.z2+radius-eps)/step)+nz);
    for(let z=z1;z<=z2;z++)prev.fill(-2,z*width+x1,z*width+x2+1);
  }
  const source=nearest(start,-1);
  if(source<0)return null;
  queue[tail++]=source;prev[source]=source;
  function visit(j,i){if(prev[j]===-1){prev[j]=i;queue[tail++]=j;}}
  while(head<tail){
    const i=queue[head++];
    if(i%width)visit(i-1,i);
    if(i%width<width-1)visit(i+1,i);
    if(i>=width)visit(i-width,i);
    if(i<count-width)visit(i+width,i);
  }
  function nearest(p,minimum=0){
    let d=.34**2,best=-1;
    const x=Math.round(p.x/step)+nx,z=Math.round(p.z/step)+nz;
    for(let j=Math.max(0,z-2);j<=Math.min(z+2,2*nz);j++)
      for(let i=Math.max(0,x-2);i<=Math.min(x+2,2*nx);i++){
        const ii=j*width+i,q=cells[ii],dist=square(p,q);
        if(prev[ii]>=minimum&&dist<d&&clearLine(boxes,p,q)){best=ii;d=dist;}
      }
    return best;
  }
  return {nearest,prev,source,boxes,start};
}

function reach(grid,end){
  if(!grid||!open(grid.boxes,end.x,end.z))return null;
  const {boxes,start,prev,source}=grid;
  const first={x:start.x,z:start.z},last={x:end.x,z:end.z};
  if(clearLine(boxes,first,last))return [first,last];
  let i=grid.nearest(last);
  if(i<0)return null;
  const chain=[last];
  while(i!==source){chain.push(cells[i]);i=prev[i];}
  chain.push(cells[i],first);
  const path=[first];
  for(i=chain.length-1;i>0;){
    let next=0;
    while(next<i-1&&!clearLine(boxes,chain[i],chain[next]))next++;
    path.push({...chain[next]});i=next;
  }
  return path;
}

export function planRoomPath(room,from,to){
  return reach(flood(blockers(room),from),to);
}

function approach(room,index,grid,any=false){
  if(!grid)return null;
  let p=room.items[index];
  let f=meta(p);
  if(!f)return null;
  if(p.on!==undefined){
    p=room.items[p.on];f=meta(p);
    if(!f)return null;
  }
  const {w,d}=placementBounds(p);
  const preferFront=f.category==='seat'||f.category==='storage';
  let best=null,rank=Infinity;
  function test(x,z,priority){
    if(!open(grid.boxes,x,z))return;
    const score=square({x,z},grid.start)+priority;
    if(score>=rank||grid.nearest({x,z})===-1)return;
    best={x,z,heading:Math.atan2(p.x-x,z-p.z)};rank=score;
  }
  if(f.mount==='rug'||f.mount==='ceiling')test(p.x,p.z,0);
  for(const offset of [0,1,3,2]){
    const r=(p.r+offset)%4;
    const priority=offset===0?0:preferFront?150:1;
    for(const distance of [.43,.63,.83,1.09])for(const t of [0,.34,-.34,.45,-.45]){
      const x=round(p.x+dx[r]*(w/2+distance)+dz[r]*t*w);
      const z=round(p.z+dz[r]*(d/2+distance)-dx[r]*t*d);
      test(x,z,priority+(t?2:0)+12*distance);
      if(any&&best)return best;
    }
  }
  return best;
}

export function usePoint(room,index,from=roomEntry){
  return approach(room,index,flood(blockers(room),from));
}

export function posePoint(room,index,from=roomEntry){
  const p=room.items[index],f=meta(p),point=usePoint(room,index,from);
  if(!point)return null;
  const seat=f.seat||0;
  if(seat){
    const sleeping=f.action==='sleep';
    return {x:p.x+dx[p.r]*(sleeping?0:.085),z:p.z+dz[p.r]*(sleeping?0:.085),
      heading:(sleeping?0:Math.PI)-p.r*Math.PI/2,y:sleeping?seat:0,seat};
  }
  return {...point,y:0,seat:0};
}

function routeError(room,tested){
  const grid=flood(tested.filter(a=>asFloor(a.p,a.f)),roomEntry);
  if(!grid)return 'entry';
  for(const [i,a] of tested.entries()){
    if(asFloor(a.p,a.f)&&a.f.action!=='inspect'&&!approach(room,i,grid,true))return 'path';
  }
  return null;
}

export function roomError(room){
  const tested=inspect(room);
  return typeof tested==='string'?tested:routeError(room,tested);
}

export function validateRoom(room){
  if(roomError(room))return null;
  const {theme,wall,floor,curtain,light,brightness}=room;
  const items=room.items.map(({id,x,z,r,y,on,color})=>({id,x,z,r,
    ...(y===undefined?{}:{y}),...(on===undefined?{}:{on}),...(color===undefined?{}:{color})}));
  return {theme,wall,floor,curtain,light,brightness,items};
}

export function snapPlacement(room,index,x,z){
  const old=room.items[index],f=meta(old);
  if(!f)return null;
  const p={...old,x:round(x),z:round(z)};
  if(f.mount==='wall'){
    if(p.r===2)p.r=0;
    if(p.r)p.x=round(wallAt(f,p.r));else p.z=round(wallAt(f,0));
  }
  if(flat(f)){
    delete p.on;
    for(let i=0;i<room.items.length;i++){
      if(i===index)continue;
      const parent=room.items[i],base=meta(parent);
      if(!base?.surface||!asFloor(parent,base))continue;
      const b=rectangle(parent,base);
      if(!covers(b,p.x,p.z,.015))continue;
      const {w,d}=placementBounds(p);
      if(w>b.x2-b.x1+eps||d>b.z2-b.z1+eps)continue;
      p.x=round(Math.max(b.x1+w/2,Math.min(b.x2-w/2,p.x)));
      p.z=round(Math.max(b.z1+d/2,Math.min(b.z2-d/2,p.z)));
      p.on=i;break;
    }
  }
  return p;
}

// Keep objects on a moving tabletop and rotate them around its centre.
export function movePlacement(room,index,next){
  const original=room.items[index];
  const r=(next.r-original.r+4)%4;
  const items=room.items.map((p,i)=>{
    if(i===index)return next;
    if(p.on!==index)return p;
    const x=p.x-original.x,z=p.z-original.z;
    return {...p,x:round(next.x+x*dz[r]+z*dx[r]),z:round(next.z+z*dz[r]-x*dx[r]),r:(p.r+r)%4};
  });
  return {...room,items};
}
export function removePlacement(room,index){
  const map=new Map();
  const items=room.items.filter((p,i)=>{
    if(i===index||p.on===index)return false;
    map.set(i,map.size);return true;
  }).map(p=>p.on===undefined?p:{...p,on:map.get(p.on)});
  return {...room,items};
}

export function findPlacement(room,id,on){
  const f=furnishingById.get(id);
  if(!f||room.items.length>=maxFurnishings)return null;
  // A room may have thousands of possible insertions. Inspect the existing
  // pieces once, then re-run path finding only for viable floor additions.
  const bounds=inspect(room);
  if(typeof bounds==='string'||routeError(room,bounds))return null;
  const items=[...room.items,null],candidate={...room,items};
  const index=items.length-1;
  const test=(x,z,r=0,parent)=>{
    const p={id,x:round(x),z:round(z),r};
    if(parent!==undefined)p.on=parent;
    const a=itemBounds(candidate,p);
    if(typeof a==='string'||(parent!==undefined&&!supported(a,bounds[parent])))return null;
    for(let j=0;j<index;j++)if(conflict(a,bounds[j],index,j))return null;
    if(asFloor(p,f)){
      items[index]=p;
      if(routeError(candidate,[...bounds,a]))return null;
    }
    return p;
  };
  if(f.mount==='wall'){
    for(const r of [0,1,3]){
      const coordinate=wallAt(f,r);
      for(let u=.0;u<X;u+=.16)for(const sign of [-1,1]){
        const p=r?test(coordinate,sign*u,r):test(sign*u,coordinate,r);
        if(p)return p;
      }
    }
    return null;
  }
  if(flat(f)){
    for(let i=0;i<index;i++){
      if(on!==undefined&&i!==on)continue;
      const source=items[i],base=meta(source);
      if(!base?.surface||!asFloor(source,base))continue;
      const bounds=placementBounds(source);
      for(const r of [source.r,(source.r+1)%4]){
        const {w,d}=placementBounds({id,r});
        if(w>bounds.w+eps||d>bounds.d+eps)continue;
        const centered=test(source.x,source.z,r,i);
        if(centered)return centered;
        for(let z=-(bounds.d-d)/2;z<=(bounds.d-d)/2+eps;z+=.085)
          for(let x=-(bounds.w-w)/2;x<=(bounds.w-w)/2+eps;x+=.085){
            const p=test(source.x+x,source.z+z,r,i);
            if(p)return p;
          }
      }
    }
    if(f.mount==='surface'||on!==undefined)return null;
  }
  if(f.mount==='ceiling'||f.mount==='rug'){
    const p=test(0,0);
    if(p)return p;
  }
  // Start by a wall. Wider cabinets are easier to fit if we try both axes.
  for(const r of [0,1,3,2]){
    const span=r%2?Z:X,depth=r%2?X:Z;
    for(let b=f.d/2-depth+.05;b<=depth-f.d/2;b+=.34){
      for(let a=f.w/2-span+.05;a<=span-f.w/2;a+=.23){
        const p=test(a*dz[r]+b*dx[r],b*dz[r]-a*dx[r],r);
        if(p)return p;
      }
    }
  }
  return null;
}

// Distinct sleep, dining, studio and reading arrangements. Mirror only the
// furniture and facing, so wall art, text and the handedness of avatars stay
// natural. Nothing here mutates the resident or an existing owner's ledger.
const themes=[
  // bed location / lounge / dining / kitchen order / focus object / light
  [0,0,0,0,26,'#ffdcaa'],[1,1,1,1,33,'#fff3d2'],[2,0,2,2,28,'#ffdcc6'],
  [0,2,1,2,27,'#ffd3a3'],[2,1,0,1,32,'#ffbf83'],[1,0,1,0,28,'#ffd993'],
  [0,1,2,1,26,'#ffe0a8'],[2,2,0,0,30,'#ffe9c5'],[1,2,2,2,31,'#ffe5b1'],
  [2,0,1,1,27,'#9dcaff'],[1,1,0,2,29,'#ffe5c1'],[0,2,2,0,33,'#ffd4cf']
];
const souvenirs={
  park:'hobby21',court:'hobby17',garden:'hobby11',wheel:'hobby4',lookout:'hobby8',school:'object47',
  hospital:'object49',market:'hobby7',fire:'hobby5',beach:'hobby2',harbor:'hobby3',airport:'hobby1',
  'village-garden':'plant17','village-hall':'hobby11','village-workshop':'hobby6','village-store':'object4'
};
// Only applied when furnishing a first room or explicitly reapplying a theme.
// An existing owner's placements and preferred light level stay authoritative.
const accents={
  quiet:['object9',-8],curious:['object47',4],outgoing:['object7',8],careful:['object50',0]
};
const collection={
  reading:'hobby11',nature:'hobby8',games:'hobby23',art:'hobby15',
  cooking:'hobby7',travel:'hobby1',sport:'hobby16'
};
const corner={music:26,art:29,travel:33,sport:32,nature:31};
export function defaultRoom(person={},theme){
  const seed=Number.parseInt(person.id?.slice(-2),10)||1;
  const index=palettes.findIndex(p=>p.id===theme);
  const n=index>=0?index:(seed*7+Math.floor((seed-1)/12))%12;
  const {id,wall,floor,curtain}=palettes[n];
  const [bed,sofa,dining,shelves,instrument,light]=themes[n];
  const [deskItem,ambient]=accents[person.temperament]??['object'+(1+seed%10),0];
  const interest=person.studioInterest;
  const items=[];
  const add=(id,x,z,r=0,on)=>items.push({id,x:round(x),z:round(z),r,...(on===undefined?{}:{on})})-1;
  const hang=(id,x,y)=>{items[add(id,x,wallAt(furnishingById.get(id),0))].y=y;};
  const colors=[.36,.43,.40];
  const [bx,bz,side,wx]=[[-2.74,-1.50,-1.39,-4.34],[-4.17,-1.50,-3.0,-1.88],
    [-3.78,-1.76,-4.64,-1.62]][bed];
  add('bed'+(n+1),bx,bz,bed===2?1:0);
  add('storage'+(1+n%3),wx,-2.31);
  const nightstand=add('table'+(16+n%3),side,bed===2?-.50:-2.29);
  add('lamp'+(5+n%10),side,items[nightstand].z,0,nightstand);
  hang('wall'+(n+1),bx,1.30);

  // Desk under the centre window. Keep a space for an existing wheelchair.
  const desk=add('table'+(1+n%6),0,-2.24);
  add('appliance'+(3+n%2),0,-2.33,0,desk);
  add(deskItem,-.56,-2.19,0,desk);
  add('plant'+(7+seed%24),.535,-2.22,0,desk);
  if(!person.usesWheelchair)add('seat'+(16+n%3),0,-1.45,2);
  const [display,library,cold]=[[1.75,3.18,4.46],[3.00,1.57,4.46],[4.24,2.79,1.55]][shelves];
  add('storage'+(4+seed%5),library,-2.43);
  const board=add('storage'+(9+n%4),display,-2.40);
  add(collection[interest]??souvenirs[person.hobby]??'hobby10',display-.32,-2.4,0,board);
  add('appliance'+(7+n%4),display+.37,-2.4,0,board);
  add('appliance'+(5+seed%2),cold,-2.315);
  hang('wall'+(20+n%6),Math.max(display,1.87),1.58);

  const [sx,sz,sr,tx,tz]=[[-4.60,1.565,1,-3.00,1.63],[-3.46,2.27,2,-3.48,1.06],
    [-4.54,1.65,1,-2.93,1.8]][sofa];
  add('seat'+(n+1),sx,sz,sr);
  add('object'+(41+n%6),tx,tz,sr%2);
  const tea=sofa===1?add('table'+(16+n%3),-4.66,1.12,sr):add('table'+(13+n%3),tx,tz,sr);
  if(sofa===1)add('hobby'+(11+seed%5),-4.66,1.12,sr,tea);
  else add('object'+(1+(seed+3)%10),tx-dz[sr]*.32,tz+dx[sr]*.32,sr,tea);
  if(sofa!==1)add('hobby'+(11+seed%5),tx+dz[sr]*.22,tz-dx[sr]*.22,sr,tea);
  const media=add('storage'+(9+(n+2)%4),-1.67,1.58,3);
  add(n===7?'appliance25':'appliance'+(1+seed%2),-1.67,1.58,3,media);
  add('lamp'+(1+n%4),-1.096,2.41);
  items[add('wall'+(16+n%4),wallAt(furnishingById.get('wall16'),1),.30,1)].y=1.51;

  const [x,z,r]=[[2.18,1.09,0],[2.96,1.42,3],[2.21,1.36,0]][dining];
  const table=add('table'+(7+n%6),x,z,r);
  add('object'+(11+seed%10),x+dz[r]*.32,z-dx[r]*.32,r,table);
  add('object'+(1+n%5),x-dz[r]*.41,z+dx[r]*.41,r,table);
  for(const sign of [-1,1]){
    if(person.usesWheelchair&&sign===-1)continue;
    const shift=colors[dining]*sign;
    add('seat'+(13+n%3),x+dx[r]*.83+dz[r]*shift,z+dz[r]*.83-dx[r]*shift,(r+2)%4);
  }
  add('object'+(41+(n+3)%6),x+dx[r]*.26,z+dz[r]*.26,r%2);
  add('plant'+(1+seed%6),4.55,-.605);
  add('hobby'+(corner[interest]??instrument),4.67,.37,3);
  if(person.companionKind){
    add(person.companionKind==='dog'?'pet2':'pet3',4.57,1.95,3);
  }else add('plant'+(1+(seed+2)%6),4.55,2.12);
  if((seed+n)%3===0||n===7){
    for(const p of items){p.x=-p.x||0;if(p.r%2)p.r=4-p.r;}
  }
  return {theme:id,wall,floor,curtain,light,brightness:(n===9?84:72)+ambient,items};
}
