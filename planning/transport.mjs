// Design study only. Never import the speculative alignments into resident routing.
import { Vector3, MathUtils } from 'three';
import { groundById, ranges, okinawa } from '../src/islands.js';
import { coastOutline } from '../src/terrain.js';
import { places } from '../src/places.js';
import { islandFootways, footPath, pathDistance, walkLoop } from '../src/routes.js';
import { railPoint, stationAccess } from '../src/rail-geometry.js';
import { stations } from '../src/rail-data.js';
import { shuttleTimes, travelPhase } from '../src/travel-schedule.js';
import { shuttleRoadPoint, shuttleStep, shopStop, roadPosition, groundHeight } from '../src/okinawa.js';
import { harborWalks } from '../src/streetscape-plan.js';
import { scooterReserve } from '../src/scooter-reserve.js';
import { bridgeHeads, deckPoint, parkingBay, walkwayStart, walkwayEnd, walkwayPoint } from '../src/scooter-bridge.js';
import { stops as busStops } from '../src/west-bay.js';
import { crossings, bayCount } from '../src/road-life.js';
import { residents } from '../src/citizens.js';
import { eligible } from '../src/garage.js';
import { ridePlan } from '../src/bridge-rides.js';

const fix = n => +n.toFixed(3);
const xy = p => [fix(p.x), fix(p.z)];
const sample = (n, fn) => Array.from({length:n+1},(_,i) => fn(i/n));
const distance = (p, q) => Math.hypot(q[0]-p[0],q[1]-p[1]);
export const length = pts => pts.slice(1).reduce((total,p,i) => total+distance(p,pts[i]),0);
export function coastline(ground) {
  const points = coastOutline(ground);
  return points.slice(points.length/2).map(xy);
}
export function geography(ids) {
  return ids.map(id => {
    const island = groundById.get(id);
    const base = point => [fix(island.x+point[0]),fix(island.z+point[1])];
    const lots = places.filter(p => p.island===id).map(p => ({
      id:p.id, name:p.name, center:base(p.local), size:p.size
    }));
    const walks = id==='okinawa' ? harborWalks.map(line=>line.map(base)) :
      islandFootways(id).map(pair => pair.map(xy));
    const reserve = scooterReserve(id);
    return {id,name:island.name,coast:coastline(island),walks,lots,
      strip:reserve && {line:reserve.line.map(base),width:reserve.width,buffer:reserve.buffer}};
  });
}

const western = ['care-island','learning-island','leisure-island'];
const railIds = ['disability','children','labor'];
const poi = ['hospital','school','wheel'];
// One reversible low-floor shuttle, separate from all walking bridges. The
// curve has straight approaches to the platforms, with continuous curvature.
export function westLine() {
  const stops = western.map((id,i) => {
    const island = groundById.get(id);
    const zone = id + ':8';
    const ring = xy(walkLoop(id)[8]);
    const at = [busStops.find(s=>s.island===id).x, ring[1]];
    const station = stations.find(s=>s.island === railIds[i]);
    const walk = footPath(zone, 'station-'+station.island, true, true);
    const local = footPath(zone,poi[i],true,true);
    return {
      name:['社區醫院','共學學校','海風摩天輪'][i], at, id, ring,
      station:station.name, platform:xy(stationAccess(station).platform),
      transfer:walk.map(xy), foot:local.map(xy),
      walkLength:fix(pathDistance(walk) + distance(at,ring)),
      islandName:island.name
    };
  });
  const [first,mid,end] = stops.map(s=>s.at);
  const line = sample(188,t=>[first[0],MathUtils.lerp(first[1],mid[1],t)]);
  const curve = sample(180,t=>{
    const u=MathUtils.clamp((t-.09)/.82,0,1), s=u**3*(10-15*u+6*u**2);
    return [fix(MathUtils.lerp(mid[0],end[0],s)),fix(MathUtils.lerp(mid[1],end[1],t))];
  });
  // Work in game seconds. Reserve four seconds per segment for easing.
  const run = path=>Math.ceil(length(path)/1.6)+4;
  const a=run(line), b=run(curve), dwell=8, layover=12;
  const oneWay=a+b+dwell, period=2*(oneWay+layover);
  return {stops, paths:[line,curve], run:[a,b], dwell, layover, oneWay, period,
    rail:sample(200,t=>xy(railPoint(.292+.279*t))), terrain:geography(western),
    shores:railIds.map(id=>coastline(groundById.get(id))), ridge:coastline(ranges[2])};
}

export function portLine() {
  const turn=.69;
  const at=t=>xy(shuttleRoadPoint(t,new Vector3()));
  const paths=[sample(112,t=>at(MathUtils.lerp(shopStop,turn,t))),
    sample(360,t=>at(turn*(1-t)))];
  const shelter=xy(shuttleStep(turn,false,2.25,-1.72));
  const start=xy(shuttleStep(turn,false,0,-1.32));
  const [ex,ez]=harborWalks[3][2];
  const access=[start,[55.5,-170.8],[okinawa.x+ex,okinawa.z+ez]];
  let maxSlope=0;
  for (let i=1;i<access.length;i++) {
    const [x,z]=access[i-1], [u,v]=access[i];
    const h=sample(100,t=>groundHeight(MathUtils.lerp(x,u,t)-okinawa.x,MathUtils.lerp(z,v,t)-okinawa.z));
    for (let j=1;j<h.length;j++) maxSlope=Math.max(maxSlope,Math.abs(h[j]-h[j-1])*100/distance(access[i-1],access[i]));
  }
  const {board,shop,leaveShop,airport} = shuttleTimes;
  const flight = travelPhase({start:0},airport*1000).endsAt/1000;
  return { paths, access, shelter, turn, grade:fix(maxSlope*100), board, shop, leaveShop, airport, flight,
    stops:[{name:'海陶工坊',at:at(shopStop)},{name:'迎風牌樓東',at:at(turn),planned:true},{name:'潮港航空站',at:at(0)}],
    arrival:leaveShop+14,departure:leaveShop+20,road:sample(320,t => xy(roadPosition(t).add(new Vector3(okinawa.x,0,okinawa.z)))),
    terrain:geography(['okinawa'])};
}

export function eastLine() {
  const [north,south] = bridgeHeads;
  const northbound=ridePlan('villa','tower',65,0);
  const southbound=ridePlan('tower','villa',65,0);
  return {
    paths:[northbound.riding.map(xy),southbound.riding.map(xy)],
    rideSeconds:fix(northbound.park-northbound.board),
    axis: sample(230,t=>xy(deckPoint(MathUtils.lerp(north.z,south.z,t)))),
    promenade:sample(160,t=>xy(walkwayPoint(MathUtils.lerp(walkwayStart,walkwayEnd,t)))),
    crossings: crossings.map(({z,slope})=>[-1.19,1.19].map(x=>xy(deckPoint(z+x*slope,x)))),
    bays:[true,false].map(home=>Array.from({length:bayCount},(_,i)=>xy(parkingBay(home,i).point))),
    eligible: residents.filter(eligible).length,
    stops:[{name:'居民住宅島',at:xy(northbound.riding[0])},{name:'101 商業與工作島',at:xy(northbound.riding.at(-1))}],
    terrain:geography([north.island.id,south.island.id]),
    reserves:geography(['airport-island',...western]).map(({id,name,strip})=>({id,name,...strip}))
  };
}

export function planningData() {
  return {west:westLine(), port:portLine(), east:eastLine()};
}
