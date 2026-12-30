// Run in Node. Measure travel for a pedestrian's *centre* using the same
// heights, railings, walls and step rejection as a street-mode key press.
import {Vector3} from 'three';
import {links,dailyLinks,groundById,regularIslands} from '../src/islands.js';
import {bridgePath,makeBridges} from '../src/bridges.js';
import {makeScooterBridge} from '../src/scooter-bridge.js';
import {makeLandmarks} from '../src/models.js';
import {stationAccess,railPoint} from '../src/rail-geometry.js';
import {stations} from '../src/rail-data.js';
import {streetTrails} from '../src/street-walk.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {createTransit} from '../src/transport.js';
import {memorialId} from '../src/memorial.js';
import {islandTopOutline} from '../src/terrain.js';
import {promenade} from '../src/promenade.js';
import {blockedOutdoorConnections} from '../src/routes.js';

const city=makeLandmarks(()=>{});
const solids=createWalkRailings([city,makeBridges().group,makeScooterBridge().group,createTransit(()=>{}).infrastructure]);
const {sample}=createWalkGround(streetTrails(),city,solids);
const round=n=>Math.round(100*n)/100;
function span(a,b,t) {
  const p=a.clone().lerp(b,t);
  const right=new Vector3(b.z-a.z,0,a.x-b.x).normalize();
  let total=0;
  for(const s of [-1,1]){
    let i=0;
    for(;i<=270;i++){
      const v=sample(p.x+s*i*.005*right.x,p.z+s*i*.005*right.z,p.y);
      if(!v || Math.abs(v.y-p.y)>.13)break;
    }
    total+=Math.max(0,i-1)*.005;
  }
  return round(total);
}
const widths=[];
for(const [from,to] of [...links,...dailyLinks]){
  if([from,to].includes(memorialId))continue;
  const path=bridgePath(from,to);
  const segments=path.slice(1).map((b,i)=>[path[i],b]);
  const [a,b]=segments.sort(([p,q],[x,y])=>y.distanceTo(x)-q.distanceTo(p))[0];
  const widthsAt=[.3,.5,.7].map(t=>span(a,b,t));
  widths.push({from,to,centre:widthsAt[1],min:Math.min(...widthsAt)});
}
const platforms=stations.filter(s=>s.island!=='housing').map(s=>{
  const {shore,landing,platform}=stationAccess(s);
  return {name:s.name,inbound:span(shore,landing,.5),outbound:span(landing,platform,.5)};
});
const lands=[...groundById.values()];
const rail=Array.from({length:1440},(_,i)=>railPoint(i/1440));
const shores=lands.map(islandTopOutline);
const clearances=lands.map(({id,radius},i)=>{
  let channel=Infinity,track=Infinity;
  for(const p of shores[i]){
    for(const q of rail)track=Math.min(track,(p.x-q.x)**2+(p.z-q.z)**2);
    shores.forEach((other,j)=>{
      if(j!==i)for(const q of other)channel=Math.min(channel,(p.x-q.x)**2+(p.z-q.z)**2);
    });
  }
  return {id,radius:round(radius),track:round(Math.sqrt(track)),channel:round(Math.sqrt(channel)),ring:promenade(lands[i]).walks[0].width};
});
const issues=new Set(regularIslands.map(g=>g.id));
const narrow=widths.filter(({from,to})=>issues.has(from)&&issues.has(to)).map(d=>d.min);
console.log(JSON.stringify({issueBridges:narrow.length,minBridge:Math.min(...narrow),minStation:Math.min(...platforms.flatMap(p=>[p.inbound,p.outbound])),blockedOutdoorConnections,clearances,widths,platforms},null,2));
if(Math.min(...narrow)<1.32 || platforms.some(s=>Math.min(s.inbound,s.outbound)<1.55) ||
    blockedOutdoorConnections.length || clearances.some(s=>s.track<2||s.channel<1.8) || widths.some(b=>!b.min)) process.exitCode=1;
