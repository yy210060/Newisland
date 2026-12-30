import {bridgePath,bridgeWidth,housingTransfer} from './bridges.js';
import {dailyLinks,links} from './islands.js';
import {memorialId} from './memorial.js';
import {stations} from './rail-data.js';
import {stationAccess,stationWalkwayClearance,stationWalkwayWidth} from './rail-geometry.js';
import {walkwayStart,walkwayEnd,walkwayPoint} from './scooter-bridge.js';

// The overview doesn't load the free-walk mesh or collision engine. Keep a
// lightweight index of the usable deck widths, including the curved seawalk
// and the already offset lanes on the promenade. Skip vertical lift shafts.
const spans=new Map();
const cell=n=>Math.floor(n/4);
const key=(x,z)=>x+1024*z;
function add(points,half){
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i];
    const x=b.x-a.x,z=b.z-a.z,d=Math.hypot(x,z);
    if(d<.001)continue;
    const span={a,x:x/d,z:z/d,slope:(b.y-a.y)/d,d,half};
    for(let j=cell(Math.min(a.x,b.x)-1);j<=cell(Math.max(a.x,b.x)+1);j++)
      for(let k=cell(Math.min(a.z,b.z)-1);k<=cell(Math.max(a.z,b.z)+1);k++){
        const id=key(j,k);
        if(!spans.has(id))spans.set(id,[]);
        spans.get(id).push(span);
      }
  }
}
for(const [from,to] of [...links,...dailyLinks]){
  if(from===memorialId || to===memorialId)continue;
  add(bridgePath(from,to),bridgeWidth(from,to)/2-(to==='red-tile-village' ? .33 : .295));
}
for(const s of stations){
  if(s.island==='housing')continue;
  const {shore,landing,platform}=stationAccess(s);
  add([shore,landing,platform],stationWalkwayClearance/2-.15);
}
add(housingTransfer.path,stationWalkwayWidth/2-.285);
const promenade=[];
for(let z=walkwayStart;z<walkwayEnd;z+=.5)promenade.push(walkwayPoint(z));
promenade.push(walkwayPoint(walkwayEnd));
add(promenade,.62);

// Work in the deck's local frame, not the actor's heading. In a bend the
// two frames can differ a great deal, particularly just after a turn.
export function crossingAt(p){
  const nearby=spans.get(key(cell(p.x),cell(p.z)));
  if(!nearby)return;
  let best=.60**2,span;
  for(const s of nearby){
    const x=p.x-s.a.x,z=p.z-s.a.z;
    const t=Math.min(s.d,Math.max(0,x*s.x+z*s.z));
    if(Math.abs(p.y-s.a.y-t*s.slope)>.18)continue;
    const d=(x-t*s.x)**2+(z-t*s.z)**2;
    if(d<best){best=d;span=s;}
  }
  return span;
}

export function deckLimit(span,p,dx,dz,radius){
  if(!span)return 1;
  const across=dx*span.z-dz*span.x;
  const lateral=(p.x-span.a.x)*span.z-(p.z-span.a.z)*span.x;
  const spare=span.half-Math.max(0,radius-.315)-Math.sign(across)*lateral;
  return Math.max(0,Math.min(1,spare/Math.max(.0001,Math.abs(across))));
}
