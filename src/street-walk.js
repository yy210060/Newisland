import {MathUtils,Vector3} from 'three';
import {harborWalks} from './streetscape-plan.js';
import {groundHeight} from './okinawa.js';
import {northHill} from './north-hill-site.js';
import {approachPoint,liftPosition} from './north-hill.js';
import {jiufenStreets,jiufenHeight} from './jiufen-lookout.js';
import {samplePath} from './mountain-scenery.js';
import {dailyLinks,groundById,regularIslands,ranges,okinawa} from './islands.js';
import {bridgePath} from './bridges.js';
import {coastalSpan} from './coastal-walk.js';
import {footPath,walkLoop} from './routes.js';
import {placesById} from './places.js';
import {terraces} from './terraces.js';
import {beachEntry,beachHeight} from './beach.js';
import {terrainSampler} from './terrain.js';
import {stations} from './rail-data.js';

// Each approach uses the pedestrian network, including switchbacks and
// both landings of each lift. No straight-line shortcuts through buildings.
export function streetTrails(){
  const trails=[];
  function add(island,name,points,place,group='沿街散步',id=place||island){
    trails.push({id,island,name,points,place,group});
  }
  // The eye needs a little more clearance than a resident's feet. Copy
  // the route before adding camera waypoints, leaving the shared graph alone.
  function route(start,end,ramp=true){
    const points=footPath(start,end,true,ramp).map(p=>p.clone());
    const land=groundById.get(placesById.get(end)?.island);
    const local=(x,z,y=1.70)=>new Vector3(land.x+x,y,land.z+z);
    if(start==='campus')points[0].z+=.39;
    if(end==='campus')points.at(-1).z+=.39;
    if(end==='villa'){
      // Turn toward the front door after passing the west porch column.
      const gate=points.at(-1),corner=points.at(-2);
      points.splice(-1,0,local(corner.x-land.x,.31,1.68),local(gate.x-land.x,.31,1.68));
    }
    if(end==='garden'){
      // Pass east of the lookout railing before turning onto the ramp.
      const {x,bottom}=terraces.garden;
      const apron=points.findIndex(p=>Math.hypot(p.x-land.x-x,p.z-land.z-bottom)<.001);
      if(apron>1)points.splice(apron-1,1,local(4.22,6.70),local(4.22,bottom));
    }
    if(end==='beach'){
      // Stay level to the crest, then descend on the actual sand slope.
      const z=land.z+beachEntry;
      const i=points.findIndex((p,i)=>i && p.z>z && points[i-1].z<z);
      if(i>0){
        const a=points[i-1],b=points[i];
        points.splice(i,0,a.clone().lerp(b,(z-a.z)/(b.z-a.z)).setY(beachHeight(beachEntry)));
      }
    }
    return points;
  }
  add('soochow','外雙溪校門',route('soochow:3','campus',false),'campus');
  for(const island of regularIslands)add(island.id,island.name,walkLoop(island.id));
  add('plaza','想法廣場',route('duck-plaza-pier','plaza'),'plaza');
  add('environment','碧潭吊橋',coastalSpan(bridgePath('environment','beach-island')),null,'跨島步道','bitan');
  for(const [from,to] of dailyLinks){
    const start=from+':0';
    const place={
      'harbor-island':'harbor','airport-island':'airport','care-island':'hospital',
      'learning-island':'school','leisure-island':'garden','civic-services-island':'fire',
      'mall-island':'tower','housing-services-island':'villa','beach-island':'beach',
      'red-tile-village':'village-hall'
    }[to];
    add(to,placesById.get(place).name,route(start,place),place,'跨島步道');
  }
  for(const [start,end] of [['campus','park'],['school','court'],['tower','villa-east'],
    ['hospital','police'],['tower','market'],
    ['village-garden','village-store']]){
    const dest=placesById.get(end);
    add(dest.island,dest.name,route(start,end),end,'設施之間');
  }
  // Start on the footpath across the terminal road, pass houses on their south
  // side, then follow the west shopfronts just beyond their awnings.
  const highStreet=[harborWalks[2][2],[-4.18,3.92],[-6.7,3.88],[-6.89,2.72],
    [harborWalks[0][1][0],2.72],[-12.13,2.72]];
  add('okinawa',placesById.get('kokusai').name,highStreet.map(([x,z])=>
    new Vector3(okinawa.x+x,groundHeight(x,z)+.03,okinawa.z+z)),'kokusai','設施之間');
  for(const {name,island} of stations){
    add(island,name,route(island+':0','station-'+island),null,'環島車站','station-'+island);
  }
  const jiufen=ranges.find(r=>r.profile==='qixing');
  const ground=terrainSampler(jiufen);
  const steps=samplePath(jiufenStreets.shuqi,.238)
    .map(([x,z])=>new Vector3(jiufen.x+x,jiufenHeight(ground,x,z),jiufen.z+z));
  add('qixing','九份豎崎路',steps,null,'山城石階');
  add('okinawa','北丘斜行升降台',hillWalk(true),'yanbaru','山城石階','hill-lift');
  add('okinawa','北丘觀景台',hillWalk(false),'yanbaru','山城石階');
  return trails;
}

function hillWalk(lift){
  const {stair,deck,liftZ}=northHill;
  const z=lift?liftZ:stair.z;
  const path=[0,.21,.42,.63,.82,1].map(u=>approachPoint(u,(z+12.60)/1.96));
  if(lift)path.push(liftPosition(0),liftPosition(15));
  else for(let i=1;i<=stair.steps;i++){
    path.push([MathUtils.lerp(stair.start,stair.end,i/stair.steps),
      MathUtils.lerp(stair.base,deck,i/stair.steps),stair.z]);
  }
  path.push([-8.63,deck,z],[-8.63,deck,-13.09],[-6.72,deck,-13.09],[-6.72,deck,-11.30]);
  return path.map(([x,y,z])=>new Vector3(okinawa.x+x,y,okinawa.z+z));
}

// Piecewise-linear feet cannot clip a switchback or leave a vertical lift.
// A separate look-ahead softens corners without cutting across them.
export function streetWalker(changed=()=>{}){
  const feet=new Vector3(), ahead=new Vector3(), behind=new Vector3();
  let points,ends,distance=0,length=0,yaw=0,pitch=0,trail,heading=0;
  const held=new Set();
  const indexAt=s=>Math.max(1,ends.findIndex(v=>v>=s));
  function sample(s,out){
    s=MathUtils.clamp(s,0,length);
    const i=indexAt(s);
    return out.lerpVectors(points[i-1],points[i],(s-ends[i-1])/(ends[i]-ends[i-1]));
  }
  function seek(value){
    distance=MathUtils.clamp(value,0,length);
    sample(distance,feet);
    const i=indexAt(distance);
    const lift=Math.hypot(points[i].x-points[i-1].x,points[i].z-points[i-1].z)<.001;
    // Always face the door at the far landing, even after a slider jump.
    const at=lift?ends[i]:distance;
    sample(at+.86,ahead);
    sample(at-.46,behind);
    if(Math.hypot(ahead.x-behind.x,ahead.z-behind.z)>.0001){
      heading=Math.atan2(ahead.x-behind.x,behind.z-ahead.z);
    }
    changed(distance,length,lift || (trail.id==='hill-lift' && feet.y>northHill.stair.base && feet.y<northHill.deck));
  }
  function select(next){
    trail=next;
    held.clear();
    yaw=pitch=0;
    points=next.points.filter((p,i,list)=>!i||p.distanceToSquared(list[i-1])>1e-8);
    if(points.length<2)throw Error('Unconnected walking route '+next.id);
    length=0;
    ends=points.map((p,i)=>i?length+=p.distanceTo(points[i-1]):0);
    seek(0);
  }
  function turn(x,y){
    yaw+=x;
    pitch=MathUtils.clamp(pitch+y,-1.04,1.04);
  }
  function step(dt){
    const forward=Number(held.has('forward'))-Number(held.has('back'));
    const side=Number(held.has('right'))-Number(held.has('left'));
    if(side)turn(side*dt*1.7,0);
    if(forward)seek(distance+dt*forward*1.74);
  }
  function aim(view,focus,aspect){
    view.aspect=aspect;
    view.fov=67+18*(1-MathUtils.smoothstep(aspect,.56,1.5));
    view.near=.035;
    view.updateProjectionMatrix();
    view.position.copy(feet);
    view.position.y+=1.05;
    const a=heading+yaw;
    const slope=Math.atan2(ahead.y-behind.y,1.32);
    const tilt=pitch+MathUtils.clamp(slope,-.32,.32)+.034;
    focus.set(Math.sin(a)*Math.cos(tilt),Math.sin(tilt),-Math.cos(a)*Math.cos(tilt))
      .multiplyScalar(2.8).add(view.position);
    view.lookAt(focus);
  }
  const lands=Array.from(groundById.values()).filter(i=>i.biome!=='memorial');
  return {feet,held,select,seek,turn,aim,step,
    resetLook(){yaw=pitch=0;},
    get hillRide(){
      return trail.id==='hill-lift'?MathUtils.clamp((feet.y-northHill.stair.base)/(northHill.deck-northHill.stair.base),0,1):null;
    },
    get length(){return length;}, get distance(){return distance;},
    get area(){
      if(trail.island==='qixing')return trail.island;
      let best,score=Infinity;
      for(const land of lands){
        const d=Math.hypot(land.x-feet.x,(land.z-feet.z)/land.along)/land.radius;
        if(d<score){best=land.id;score=d;}
      }
      return best;
    }
  };
}
