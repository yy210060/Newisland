import {stations} from './rail-data.js';
import {stationAccess} from './rail-geometry.js';
import {housingTransfer} from './bridges.js';
import {gates, hallPoint, stops} from './west-bay.js';

const bearing=(from,to)=>Math.atan2(to.x-from.x,from.z-to.z);

// A stop belongs to the physical platform, independent of a timetable or
// direction. Always stand on the landward half, clear of both door queues.
const train=stations.map((station,index)=>{
  const {platform,landing,shore}=stationAccess(station);
  const point=platform.clone().lerp(landing,.53);
  // At Anju the old straight connection to shore no longer exists.
  const exit=station.island==='housing' ? housingTransfer.path[2] : shore;
  return {kind:'train',index,name:station.name,area:station.island,point,heading:bearing(point,exit)};
});

const bus=stops.map((stop,index)=>{
  const point=gates[index].clone();
  // B1 opens onto three east-facing shelters and the transfer hall's south
  // platform. In the hall, face the tactile route to the station lifts.
  const exit=stop.island ? point.clone().setX(stop.x+4.45) : hallPoint(-55.8,25.5);
  return {kind:'bus',index,name:stop.name,area:stop.island??stop.id,point,heading:bearing(point,exit)};
});

export const walkStops=[...train,...bus];

export function walkStop(kind,index) {
  if (!Number.isInteger(index)) return null;
  return (kind==='train' ? train[index] : kind==='bus' ? bus[index] : null) ?? null;
}

export function nearbyStop(feet,area=feet?.area) {
  if (!feet) return null;
  for (const stop of walkStops) {
    if (area!==stop.area) continue;
    const {point}=stop;
    if (Math.abs(feet.y-point.y)<.16 && (feet.x-point.x)**2+(feet.z-point.z)**2<=1) return stop;
  }
  return null;
}

// Validate the floor, body clearance, and the first stride. In particular,
// do not use a map-wide spawn fallback: a blocked platform must never send
// the passenger to another floor, the tracks, or the carriageway.
export function stopLanding(stop,ground) {
  if (!stop) return null;
  const {point,heading,area}=stop;
  const dx=Math.sin(heading),dz=-Math.cos(heading);
  for (const inset of [0,.3,.6,.85]) {
    const x=point.x+inset*dx,z=point.z+inset*dz;
    const surface=ground.sample(x,z,point.y,area);
    if (!surface || surface.area!==area || Math.abs(surface.y-point.y)>.15) continue;
    const {y}=surface;
    const clear=(u,v)=>{
      const s=ground.sample(x+u*dx-v*dz,z+u*dz+v*dx,y,area);
      return s?.area===area && Math.abs(s.y-y)<.15;
    };
    if (clear(0,.20) && clear(0,-.20) && clear(-.18,0) && clear(.22,0) && clear(.46,0))
      return {x,y,z,area,heading};
  }
  return null;
}
