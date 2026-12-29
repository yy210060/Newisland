import {Box3, Matrix4, Vector3} from 'three';
import {dailyLinks, groundById, links, okinawa, ranges} from './islands.js';
import {memorialId} from './memorial.js';
import {elevation, shore, terrainSampler} from './terrain.js';
import {groundHeight} from './okinawa.js';
import {places} from './places.js';
import {distanceToFootway, outdoorFootprints} from './outdoor-paths.js';
import {islandFootways} from './routes.js';
import {airportSeatPlot, plazaScreenPlot} from './streetscape-plan.js';
import {gatePiers} from './entrances.js';
import {entranceLine, terraces} from './terraces.js';
import {waterCourt} from './district-designs.js';
import {bridgeLobbies, bridgePath, housingTransfer, lobbyApproach} from './bridges.js';
import {stations} from './rail-data.js';
import {stationAccess, stationFeeder, stationWalkwayClearance} from './rail-geometry.js';
import {approaches, hallPoint} from './west-bay.js';
import {bayLifts} from './west-bay-transfer.js';
import {walkwayStart, walkwayEnd, walkwayPoint} from './scooter-bridge.js';
import {duckStops} from './plaza-ferry.js';
import {axis, carX, civicLiftBase, deck, east, west} from './civic-access.js';
import {northHill} from './north-hill-site.js';
import {samplePath} from './mountain-scenery.js';
import {jiufenStreets} from './jiufen-lookout.js';

// A small spatial hash keeps per-step work local, even on the long bridges.
// Coordinates are always world-space, in the same units as resident footpaths.
const cell = n => Math.floor(n / 3);
const key = (x,z) => x + z * 1024;
function insert(grid, item, left, back, right, front) {
  for (let i=cell(left); i<=cell(right); i++) {
    for (let j=cell(back); j<=cell(front); j++) {
      const id=key(i,j);
      if (!grid.has(id)) grid.set(id,[]);
      grid.get(id).push(item);
    }
  }
}
const localPoint = (land,[x,y,z]) => new Vector3(land.x+x,y,land.z+z);
const maxStep = .21;
const pos = ({x,y,z},area) => ({x,y,z,area});

// Index the static district props on first visit only. Each instanced tree,
// planter or fixture gets its own bounds, never the bounds of a whole batch.
const propCache = new WeakMap();
function indexProps(group) {
  if (propCache.has(group)) return propCache.get(group);
  const props=new Map(), local=new Matrix4(), world=new Matrix4(), box=new Box3();
  group.updateWorldMatrix(true,true);
  group.traverse(mesh=>{
    if (!mesh.isInstancedMesh || !mesh.instanceColor || mesh.userData.sliding) return;
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    for (let i=0; i<mesh.count; i++) {
      mesh.getMatrixAt(i,local);
      box.copy(mesh.geometry.boundingBox).applyMatrix4(world.multiplyMatrices(mesh.matrixWorld,local));
      const {min,max}=box;
      // Ignore pavement, trim, canopies and oversized rotated slabs. Buildings
      // use their explicit lots so eaves can overhang the pavement.
      if (max.y-min.y<.17 || max.y<1.86 || min.y>12 || max.x-min.x>4 || max.z-min.z>4) continue;
      const item={left:min.x-.085, right:max.x+.085, back:min.z-.085, front:max.z+.085, low:min.y, high:max.y};
      insert(props,item,item.left,item.back,item.right,item.front);
    }
  });
  propCache.set(group,props);
  return props;
}

function buildings(land) {
  const blocks=[];
  const terrace=Object.values(terraces).find(t=>t.island===land.id);
  function rect([x,z,w,d],padding=.14) {
    blocks.push({left:land.x+x-w/2-padding, right:land.x+x+w/2+padding,
      back:land.z+z-d/2-padding, front:land.z+z+d/2+padding});
  }
  for (const b of outdoorFootprints(land)) {
    if (terrace && (terraces[b.id] || b.id===land.id)) continue;
    // The path planner's .34 buffer is for turning corners. A pedestrian
    // walking up to a door needs less clearance.
    blocks.push({left:b.minX+.20, right:b.maxX-.20, back:b.minZ+.20, front:b.maxZ-.20});
  }
  if (terrace) rect(terrace.lot,.06);
  if (land.id==='environment') rect(waterCourt,.03);
  if (land.id==='soochow') for (const p of gatePiers) rect([...p.local,...p.size]);
  if (land.id==='plaza') {
    for (const side of [-1,1]) rect([plazaScreenPlot.local[0]+side*3.72,plazaScreenPlot.local[1]-.12,.58,1.46]);
  }
  if (land.id==='leisure-island') {
    const wheel=places.find(p=>p.id==='wheel');
    rect([...wheel.local,...wheel.size]);
  }
  if (land.id==='harbor-island') {
    const harbor=places.find(p=>p.id==='harbor');
    rect([harbor.local[0],harbor.local[1]-.65,3.18,1.36]);
  }
  if (land===okinawa) {
    rect([...airportSeatPlot.local,...airportSeatPlot.size]);
    for (const p of places) {
      if (p.island===land.id && !['shureimon','yanbaru'].includes(p.id)) rect([...p.local,...p.size]);
    }
  }
  return blocks;
}

// Connect the hospital and school walks through the passenger hall, without
// making the bus roadway walkable. The east lift opens onto Childhood station.
function westBay(ribbon,lift) {
  const area='west-bay';
  const [north,south,...stops]=approaches();
  for (const entry of [north,south]) {
    const [a,b]=entry.path;
    const bend=a.clone().setZ(a.z+(entry===north ? -1 : 1));
    ribbon([a,bend,b],.70,area,entry.island);
  }
  for (const {path:[edge,end,ring],island} of stops) {
    ribbon([edge.clone().setX(edge.x+.62),end,ring],.58,island);
  }
  const westDoor=hallPoint(-64,25.5),eastDoor=hallPoint(-55.8,25.5);
  ribbon([north.path[0],hallPoint(-57,25.5)],.69,area);
  ribbon([south.path[0],westDoor,eastDoor],.69,area);
  const [left,right]=bayLifts.map(({x,z,bottom})=>new Vector3(x,bottom,z));
  const a=left.clone().setY(4.60), b=right.clone().setY(4.60);
  ribbon([eastDoor,left],.57,area);
  lift(left,a,area);
  ribbon([a,hallPoint(-53,32,4.60),b],.50,area);
  lift(right,b,area);
  const {shore,landing}=stationAccess(stations.find(s=>s.island==='children'));
  const seam=stationFeeder(shore,landing);
  const joint=landing.clone().lerp(shore,(seam.x-landing.x)/(shore.x-landing.x));
  ribbon([right,right.clone().setZ(right.z+.82),seam,joint],.46,area,'children');
}

function onHillDeck(x,z) {
  const {west,east,back,front,bow}=northHill;
  return (x>west+.16 && x<east-.16 && z>back+.16 && z<front-.12)
    || ((x-bow.x)/(bow.rx-.15))**2+((z-front)/(bow.rz-.15))**2<1;
}

export function createWalkGround(trails, landmarks) {
  const lands=new Map(), spans=new Map(), walls=new Map(), lifts=[];
  for (const land of groundById.values()) {
    if (land.id===memorialId) continue;
    const extent=land.radius*1.28;
    const group=landmarks?.children.find(g=>g.userData.area===land.id);
    for (const b of buildings(land)) insert(walls,b,b.left,b.back,b.right,b.front);
    insert(lands,{land,group},land.x-extent,land.z-extent*land.along,
      land.x+extent,land.z+extent*land.along);
  }

  // Only constructed surfaces over water or above the island need ribbons.
  // Inland movement samples the full terrain, independently of the tour.
  function ribbon(points,half,from,to=from) {
    for (let i=1;i<points.length;i++) {
      const a=points[i-1], b=points[i], dx=b.x-a.x, dz=b.z-a.z, len2=dx*dx+dz*dz;
      if (len2<1e-8) continue;
      const segment={a,dx,dz,dy:b.y-a.y,len2,r2:half*half,from,to,mid:(points.length-1)/2-i+1};
      insert(spans,segment,Math.min(a.x,b.x)-half,Math.min(a.z,b.z)-half,
        Math.max(a.x,b.x)+half,Math.max(a.z,b.z)+half);
    }
  }
  function lift(base,top,area,hill=false) {
    lifts.push({low:pos(base,area),high:pos(top,area),hill});
  }
  for (const [from,to] of [...links,...dailyLinks]) {
    if ([from,to].includes(memorialId)) continue;
    const path=bridgePath(from,to);
    if (bridgeLobbies.has(to) && path.length===4 && path[1].y>path[0].y+1) {
      for (const [id,upper] of [[from,path[1]],[to,path[2]]]) {
        const {base,axis}=bridgeLobbies.get(id);
        lift(base,upper,id);
        ribbon([base.clone().addScaledVector(axis,-lobbyApproach),base],.64,id);
      }
      ribbon(path.slice(1,3),.73,from,to);
    } else {
      const half=to==='red-tile-village' ? .97 : to==='beach-island' ? .73 : .43;
      ribbon(path,half,from,to);
    }
  }
  for (const s of stations) {
    // Anju station is reached exclusively from the Guandu bridge deck.
    if (s.island==='housing') continue;
    const {shore,landing,platform}=stationAccess(s);
    ribbon([shore,landing,platform],stationWalkwayClearance/2-.15,s.island);
  }
  ribbon(housingTransfer.path,.49,'housing');
  westBay(ribbon,lift);
  const walkway=[];
  for (let z=walkwayStart; z<walkwayEnd; z+=.36) walkway.push(walkwayPoint(z));
  walkway.push(walkwayPoint(walkwayEnd));
  ribbon(walkway,.62,'mall-island','housing-services-island');
  for (const [id,{shore,board}] of Object.entries(duckStops)) {
    const bank=new Vector3(shore[0],1.66,shore[1]);
    ribbon([bank,bank.clone().lerp(new Vector3(board[0],1.15,board[1]),.90).setY(1.15)],
      .45,id==='campus'?'soochow':id);
  }
  for (const t of Object.values(terraces)) {
    const land=groundById.get(t.island);
    for (const ramp of [false,true]) ribbon(entranceLine(t,ramp).map(p=>localPoint(land,p)),
      ramp ? .32 : t.width/2-.19,t.island);
  }
  const civic=groundById.get('civic-services-island');
  const upper=civicLiftBase.clone().setY(deck);
  lift(civicLiftBase,upper,civic.id);
  ribbon([civicLiftBase.clone().add(new Vector3(0,0,1.19)),civicLiftBase],.33,civic.id);
  ribbon([upper,localPoint(civic,[carX,deck,axis])],.33,civic.id);
  ribbon([west+.22,east-.22].map(x=>localPoint(civic,[x,deck,axis])),.42,civic.id);

  const stairs=trails.find(t=>t.id==='yanbaru')?.points;
  const rail=trails.find(t=>t.id==='hill-lift')?.points;
  if (stairs && rail) {
    ribbon(stairs,.33,okinawa.id);
    ribbon(rail.slice(0,7),.33,okinawa.id);
    lift(rail[6],rail[7],okinawa.id,true);
    ribbon(rail.slice(7),.33,okinawa.id);
  }
  const oldStreet=trails.find(t=>t.id==='qixing');
  if (oldStreet) {
    const mountain=ranges.find(r=>r.profile==='qixing'), at=terrainSampler(mountain);
    ribbon(oldStreet.points,.29,'qixing');
    for (const name of ['qingbian','jishan','hillside']) {
      const points=samplePath(jiufenStreets[name],.2).map(([x,z])=>{
        let y=at(x,z)+.061;
        if (name==='qingbian' && x>=1.5) {
          const grade=x<3?6.8+(x-1.5)*.5:x<4.6?7.57:x<9?7.63:7.63-(x-9)*.42;
          y=Math.max(y,grade);
        }
        return localPoint(mountain,[x,y,z]);
      });
      ribbon(points,.25,'qixing');
    }
  }

  function hasProp({group,land},id,x,y,z) {
    const props=group && indexProps(group).get(id);
    if (!props) return false;
    for (const b of props) {
      if (x<=b.left || x>=b.right || z<=b.back || z>=b.front || b.high<=y+.18 || b.low>=y+1.16) continue;
      // A tree crown's box includes empty corners above the sidewalk. Keep
      // the centre of marked walks open underneath foliage, not trunks.
      const edge=x<b.left+.085 || x>b.right-.085 || z<b.back+.085 || z>b.front-.085;
      if ((edge || b.low>y+.55 || b.high<y+.48) &&
          islandFootways(land.id).some(([a,c])=>distanceToFootway(x,z,a,c)<.23)) continue;
      return true;
    }
    return false;
  }
  function insideWall(id,x,z) {
    return walls.get(id)?.some(b=>x>b.left && x<b.right && z>b.back && z<b.front) ?? false;
  }

  // Match the nearest centreline first, with a strict height gate. Looking
  // down from a skywalk cannot drop a walker onto an overlapping road.
  function sample(x,z,nearY,areaHint) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
    const id=key(cell(x),cell(z));
    // The rounded ends of a stair or ramp must stop at the actual facade.
    if (insideWall(id,x,z)) return null;
    const known=Number.isFinite(nearY);
    let best=Infinity, y, area;
    const segments=spans.get(id);
    if (segments) for (const seg of segments) {
      const u=x-seg.a.x,v=z-seg.a.z;
      const t=Math.min(1,Math.max(0,(u*seg.dx+v*seg.dz)/seg.len2));
      const d2=(u-seg.dx*t)**2+(v-seg.dz*t)**2;
      if (d2>seg.r2 || d2>=best) continue;
      const h=seg.a.y+t*seg.dy;
      if (known && Math.abs(h-nearY)>maxStep) continue;
      best=d2;
      y=h;
      area=t<seg.mid ? seg.from : seg.to;
    }
    if (area) return {area,y};
    const candidates=lands.get(id);
    if (!candidates) return null;
    for (const region of candidates) {
      const {land}=region;
      const dx=x-land.x,dz=z-land.z,scaled=dz/land.along;
      if (Math.hypot(dx,scaled)>shore(Math.atan2(scaled,dx),land.radius,land.seed)*.925-.15) continue;
      if (land===okinawa && onHillDeck(dx,dz) && (!known || Math.abs(nearY-northHill.deck)<=maxStep)) {
        return {area:land.id,y:northHill.deck};
      }
      const h=land===okinawa ? groundHeight(dx,dz) : elevation(dx,dz,land);
      if (h<.19 || (known && Math.abs(h-nearY)>maxStep)) continue;
      if (hasProp(region,id,x,h,z)) continue;
      area=land.id;
      y=h;
      if (area===areaHint) break;
    }
    return area ? {area,y} : null;
  }

  function liftAt(feet) {
    for (const {low,high,hill} of lifts) {
      const from=feet.y<(low.y+high.y)/2 ? low : high;
      if (Math.abs(feet.y-from.y)<=maxStep && Math.hypot(feet.x-from.x,feet.z-from.z)<(hill ? .58 : .82))
        return {...(from===low?high:low),from:{...from},hill};
    }
    return null;
  }

  function safeSpawn(point,area) {
    function tryPoint(x,z,nearY) {
      const s=sample(x,z,nearY,area) ?? sample(x,z,undefined,area);
      return s && (!area || s.area===area) ? {x,z,...s} : null;
    }
    if (point) {
      const direct=tryPoint(point.x,point.z,point.y);
      if (direct) return direct;
      for (const r of [.24,.5,.83,1.25,1.8,2.5,3.5]) for (let i=0;i<16;i++) {
        const a=i*Math.PI/8;
        const p=tryPoint(point.x+r*Math.cos(a),point.z+r*Math.sin(a),point.y);
        if (p) return p;
      }
    }
    for (const t of trails) if (t.island===area) {
      for (let i=t.points.length-1;i>=0;i--) {
        const {x,z,y}=t.points[i], p=tryPoint(x,z,y);
        if (p) return p;
      }
    }
    if (area==='west-bay') return pos(hallPoint(-62,25.5),area);
    const land=groundById.get('soochow');
    return {x:land.x,y:1.65,z:land.z+terraces.campus.bottom,area:land.id};
  }
  return {sample,safeSpawn,liftAt};
}
