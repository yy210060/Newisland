import {terraces,entranceLine,terraceExit,terraceBase} from './terraces.js';
import { walkwayPoint, walkwayStart, walkwayEnd, westExit } from './scooter-bridge.js';
import { clearWaypoint, distanceToFootway, outdoorFootprints, outdoorRoute } from './outdoor-paths.js';
import * as THREE from 'three';
import { dailyIslands, dailyLinks, groundById, inset, islands, links, overseasIslands } from './islands.js';
import { housingTransfer, bridgePath, bridgeLobbies, lobbyApproach } from './bridges.js';
import { villageRoom } from './village-layout.js';
import { places, placesById, buildingAccess, streetAccess } from './places.js';
import { dwell, lap, stations } from './rail-data.js';
import { stationAccess, stationGate } from './rail-geometry.js';
import { shore } from './terrain.js';
import { duckStops } from './plaza-ferry.js';
import { beachHeight } from './beach.js';
import { memorialId } from './memorial.js';

const graph = new Map();
const rings = new Map();
const walkways = new Map();
const ringWalks = new Map();
const footprints = new Map();
export const blockedOutdoorConnections = [];
let waypoint = 0;
const cache = new Map();
const durations = new WeakMap();
// Never accelerate a transfer to catch a train. Reject connections outside the time budget.
const feederSpeed = 2.4;

function point(id, vector) {
  graph.set(id, { vector, edges: [] });
  return id;
}

function connect(a, b) {
  const g = graph.get(a), h = graph.get(b);
  const cost = g.vector.distanceTo(h.vector);
  g.edges.push([b, cost]);
  h.edges.push([a, cost]);
}

function connectInside(island, from, to, entrance = null) {
  const a = graph.get(from).vector, b = graph.get(to).vector;
  const found = outdoorRoute(island, footprints.get(island.id), a, b, entrance);
  if (!found) blockedOutdoorConnections.push([island.id, from, to]);
  const path = found ?? [a, b];
  const ids = [from, ...path.slice(1, -1).map(vector => point('detour-' + waypoint++, vector)), to];
  for (let i = 1; i < ids.length; i++) connect(ids[i - 1], ids[i]);
  // The shared commute clock keeps the original edge lengths. Where a
  // new apron replaces the old door, pave only from its foot to the street.
  const t = terraces[entrance];
  const paved = t?.via
    ? [...terraceExit(t).map(([x,z]) => new THREE.Vector3(island.x+x,terraceBase,island.z+z)), ...path.slice(1)]
    : path;
  const walks = walkways.get(island.id);
  for (let i = 1; i < paved.length; i++) walks.push([paved[i-1], paved[i]]);
  return path;
}

function nearest(id, vector) {
  return rings.get(id).reduce((best, current) =>
    graph.get(current).vector.distanceToSquared(vector) < graph.get(best).vector.distanceToSquared(vector) ? current : best);
}

for (const island of [...islands, ...dailyIslands, inset, ...overseasIslands]) {
  footprints.set(island.id, outdoorFootprints(island));
  walkways.set(island.id, []);
  const ring = Array.from({ length: 16 }, (_, i) => {
    const angle = i * Math.PI / 8;
    // Keep the red-tile homes on their original village lanes as the coast grows.
    const r = shore(angle, island.biome==='village' ? 17 : island.ringRadius ?? island.radius, island.seed) * .73;
    const z = Math.sin(angle) * r * island.along;
    const y = island.biome === 'beach' ? beachHeight(z) : 1.7;
    const vector = new THREE.Vector3(island.x + Math.cos(angle) * r, y, island.z + z);
    // Leave room to turn in front of the lift instead of cutting through a side wall.
    const lobby = bridgeLobbies.get(island.id);
    if (lobby) {
      const offset = vector.clone().sub(lobby.base);
      const lateral = Math.abs(offset.x*lobby.axis.z-offset.z*lobby.axis.x);
      if (lateral < (island.id==='labor'?3.8:3.12)) vector.addScaledVector(lobby.axis, Math.min(0,-1.52-offset.dot(lobby.axis)));
    }
    return point(`${island.id}:${i}`, clearWaypoint(island, footprints.get(island.id), vector));
  });
  rings.set(island.id, ring);
  const runs = ring.flatMap((id, i) => connectInside(island, id, ring[(i + 1) % ring.length]).slice(0, -1));
  ringWalks.set(island.id, [...runs, runs[0]]);
}
// Insert a pedestrian-only branch on each ring without changing its paving
// or the cycle route used by the shared resident ledger.
const promenadeNodes = new Set();
function attachPromenade(island, index, z) {
  const [a,b] = rings.get(island).slice(index,index+2);
  const start = graph.get(a).vector, end = graph.get(b).vector;
  const x = walkwayPoint(z).x;
  const p = start.clone().lerp(end,(x-start.x)/(end.x-start.x));
  const id = point('tidal-'+island,p);
  connect(a,id);
  connect(id,b);
  return id;
}
let prior = attachPromenade('mall-island',3,walkwayStart);
for(let z=walkwayStart+.25; z<walkwayEnd; z+=.5) {
  const p = walkwayPoint(z);
  p.y += .05;
  const id = point('tidal-walk-'+z,p);
  promenadeNodes.add(id);
  connect(prior,id);
  prior = id;
}
connect(prior,attachPromenade('housing-services-island',12,walkwayEnd));
connect(point(westExit.id,westExit.point),westExit.node);

const housingJoint='housing-transfer-joint';
let beachLanding;
for (const [from, to] of [...links, ...dailyLinks]) {
  const path = bridgePath(from, to);
  const ident = `${from}:${to}`;
  const nodes = path.map((vector, i) => point(`${ident}:${i}`, vector));
  function connectEnd(id, index) {
    const island = groundById.get(id);
    const base = path[index];
    const site = bridgeLobbies.get(id);
    if (site && site.base.equals(base)) {
      const approach = base.clone().addScaledVector(site.axis,-lobbyApproach);
      const lobby = point(nodes[index]+'-lobby',approach);
      connectInside(island, nearest(id,approach), lobby);
      connectInside(island, lobby, nodes[index]);
    } else connectInside(island, nearest(id,base), nodes[index]);
  }
  connectEnd(from,0);
  if (from !== memorialId && to !== memorialId) {
    // Keep the original lift node ids and split only the elevated span.
    const crossing=ident==='housing:housing-services-island'
      ? [...nodes.slice(0,2),point(housingJoint,housingTransfer.joint),...nodes.slice(2)]
      : nodes;
    for (let i = 1; i < crossing.length; i++) connect(crossing[i - 1], crossing[i]);
  }
  connectEnd(to,path.length-1);
  if(to==='beach-island')beachLanding=nodes.at(-1);
  if (from === 'justice' && to === 'soochow') {
    const island = groundById.get(from);
    const portico = point('justice-portico', new THREE.Vector3(island.x - .5, 1.65, island.z + .35));
    connectInside(island, nodes[0], portico);
  }
}
for (const place of places) {
  const island = groundById.get(place.island);
  if (!island || !rings.has(island.id)) continue;
  const access = streetAccess(place);
  const toWorld = ([x, y, z]) => new THREE.Vector3(island.x + x, y, island.z + z);
  const door = toWorld(access.door);
  const id = point(place.id, door);
  const approach = access.approach ? toWorld(access.approach) : door;
  const start = access.approach ? point(id + '-approach', approach) : id;
  connectInside(island, start, nearest(island.id, place.model === 'village-home' ? door : approach), id);
  if(id==='beach'){
    // Keep the arrival on the dry crest. Turn west of the beach furniture
    // instead of circling the swimming area through the shallows.
    const crest=point('beach-crest',new THREE.Vector3(island.x,1.65,island.z-1.5));
    connectInside(island,beachLanding,crest);
    connectInside(island,crest,start);
  }
  // East residents can reach the west lift along the courtyard.
  // Keep their waterfront and quiet reading route on the original ring.
  if(id==='villa-east'){
    connectInside(island,start,island.id+':6',id);
    const path = point('housing-west-walk',new THREE.Vector3(island.x-9.1,1.7,island.z+2.1));
    connectInside(island,island.id+':6',path);
    connectInside(island,path,island.id+':9');
  }
  if (start !== id) {
    connect(start, id);
    walkways.get(island.id).push([approach, door]);
  }
}

for (const [id, land] of [['campus', 'soochow'], ['plaza', inset.id]]) {
  const { shore, board } = duckStops[id];
  const bank = new THREE.Vector3(shore[0], 1.66, shore[1]);
  const pier = new THREE.Vector3(shore[0] + (board[0] - shore[0]) * .90, 1.15, shore[1] + (board[1] - shore[1]) * .90);
  const shoreId = point(`duck-${id}-shore`, bank);
  connectInside(groundById.get(land), shoreId, nearest(land, bank));
  if (id === 'plaza') connectInside(inset, shoreId, 'plaza');
  connect(point(`duck-${id}-pier`, pier), `duck-${id}-shore`);
}

const stationNode = station => 'station-' + station.island;
for (const station of stations) {
  if(station.island==='housing'){
    // The station has a single entrance on the Guandu Bridge deck. Both
    // lift lobbies share this spur, including the turn and the flush kerb.
    const {path}=housingTransfer;
    let last=point(stationNode(station),path[0]);
    for(let i=1;i<path.length-1;i++){
      const next=point(i===1?'ramp-housing':'housing-transfer-'+i,path[i]);
      connect(last,next);
      last=next;
    }
    connect(last,housingJoint);
    continue;
  }
  const { shore, landing, platform } = stationAccess(station);
  const bank = point('bank-' + station.island, shore);
  const ramp = point('ramp-' + station.island, landing);
  const stop = point(stationNode(station), platform);
  connectInside(groundById.get(station.island), nearest(station.island, shore), bank);
  connect(bank, ramp);
  connect(ramp, stop);
}

export function islandFootways(id) { return walkways.get(id) ?? []; }

export function walkwayOpen(island, x, z, radius = 0) {
  return islandFootways(island.id).every(([a, b]) =>
    distanceToFootway(island.x + x, island.z + z, a, b) >= .59 + radius);
}

const walkingOnly = new WeakSet();
export const usesPromenade = path => walkingOnly.has(path);

export function footPath(from, to, pedestrian = true, ramp = false) {
  const key = `${from}:${to}:${pedestrian}:${ramp}`;
  if (cache.has(key)) return cache.get(key);
  if (!graph.has(from) || !graph.has(to)) return [];
  const pending = new Map([[from, 0]]);
  const best = new Map([[from, 0]]);
  const parents = new Map();
  while (pending.size) {
    let id = null, cost = Infinity;
    for (const [entry, distance] of pending) if (distance < cost) { id = entry; cost = distance; }
    pending.delete(id);
    if (id === to) break;
    for (const [next, distance] of graph.get(id).edges) {
      if (!pedestrian && promenadeNodes.has(next)) continue;
      if (cost + distance >= (best.get(next) ?? Infinity)) continue;
      pending.set(next, cost + distance);
      best.set(next, cost + distance);
      parents.set(next, id);
    }
  }
  if (!best.has(to)) return [];
  const path = [];
  const crossing = [];
  for (let id = to; id; id = parents.get(id)) {
    const p = graph.get(id).vector.clone();
    if (promenadeNodes.has(id)) crossing.push(p);
    path.unshift(p);
  }
  // Keep opposing travellers on their own side, tapering to the ring at each end.
  if (crossing.length) {
    walkingOnly.add(path);
    // The parent chain runs from destination to origin.
    const direction = Math.sign(crossing[0].z-crossing.at(-1).z);
    for (const p of crossing) {
      const taper = THREE.MathUtils.smoothstep(Math.min(p.z-walkwayStart,walkwayEnd-p.z),0,1.5);
      p.x -= direction*.385*taper;
    }
  }
  if(pedestrian && from!==to) {
    for(const id of [from,to]){
      const t=terraces[id];
      if(!t)continue;
      const island=groundById.get(t.island);
      const access=entranceLine(t,ramp).map(([x,y,z])=>new THREE.Vector3(island.x+x,y,island.z+z));
      if (t.via) for (const [x,z] of t.via) access.push(new THREE.Vector3(island.x+x,terraceBase,island.z+z));
      const n=id==='campus'?2:1;
      if(id===from)path.splice(0,n,...access);
      else path.splice(-n,n,...access.reverse());
    }
  }
  cache.set(key, path);
  return path;
}

export function walkLoop(island) { return ringWalks.get(island) ?? []; }

export function joinedFootRoute(fromIsland, origin, toIsland, destination) {
  const fromRing = rings.get(fromIsland), toRing = rings.get(toIsland);
  if (!fromRing || !toRing) return null;
  const to = nearest(toIsland, destination), toPoint = graph.get(to).vector;
  const from = nearest(fromIsland, origin);
  const lead = outdoorRoute(groundById.get(fromIsland), footprints.get(fromIsland), origin, graph.get(from).vector);
  if (!lead) return null;
  const main = footPath(from, to);
  if (!main.length) return null;
  // Start on the selected waypoint network and stay out of the resident's building.
  return [...lead, ...main.slice(1), toPoint];
}

export function pathDistance(path) {
  if (!durations.has(path)) {
    const segments = path.slice(1).map((end, i) => end.distanceTo(path[i]));
    durations.set(path, { segments, total: segments.reduce((sum, value) => sum + value, 0) });
  }
  return durations.get(path).total;
}

export function walkPosition(path, progress, result = new THREE.Vector3()) {
  if (!path.length) return result.set(0, 1.7, 0);
  if (path.length === 1) return result.copy(path[0]);
  let left = THREE.MathUtils.clamp(progress, 0, 1) * pathDistance(path);
  const { segments } = durations.get(path);
  for (let index = 1; index < path.length; index++) {
    const start = path[index - 1], end = path[index];
    const segment = segments[index - 1];
    if (left <= segment && segment > 0) return result.lerpVectors(start, end, left / segment);
    left -= segment;
  }
  return result.copy(path.at(-1));
}

const residenceCache = new Map();
export function residencePath(floor, home = 'villa', room = 1) {
  const key = `${home}:${floor}:${room}`;
  if (residenceCache.has(key)) return residenceCache.get(key);
  const place = placesById.get(home);
  const ground = buildingAccess(place);
  const upper = buildingAccess(place, floor);
  const island = groundById.get(place.island);
  const [x, z] = place.local;
  const door = [x + (room - 3) * .74, upper.room[1], z + .70];
  const bed = [door[0], door[1], z - place.size[1] / 2 + 2.43];
  const roomOffset = place.model === 'village-home' ? villageRoom(place, room) : null;
  const points = roomOffset ? [ground.door, ground.lobby, [x + roomOffset.x, ground.room[1], z + roomOffset.hallZ],
    [x + roomOffset.x, ground.room[1], z + roomOffset.bedsideZ]] :
    [ground.door, ground.lobby, [ground.lift[0], ground.lift[1], z + .70], ground.lift, upper.lift, [upper.lift[0], door[1], door[2]], door, bed];
  const path = points.map(([x, y, z]) => new THREE.Vector3(x + island.x, y, z + island.z));
  residenceCache.set(key, path);
  return path;
}

export function residenceSleepPosition(floor, home, room, result) {
  const path = residencePath(floor, home, room);
  result.copy(path.at(-1));
  const place = placesById.get(home);
  if (place.model === 'village-home') {
    const layout = villageRoom(place, room);
    result.z += layout.sleepZ - layout.bedsideZ;
    result.y += .13;
  } else {
    result.z -= .395;
    result.y += .18;
  }
  return result;
}

// Reserve the final tenth for moving from the foot of the bed onto the mattress.
export function residencePosition({ floor, home, room }, progress, result) {
  const path = residencePath(floor, home, room);
  if (progress <= .9) return walkPosition(path, progress / .9, result);
  return residenceSleepPosition(floor, home, room, result).lerp(path.at(-1), THREE.MathUtils.smoothstep(1 - progress, 0, .1));
}

export function railItinerary(state, epoch, enterSeconds = 0, exitSeconds = 0, ramp = false, booked) {
  if (!Number.isFinite(epoch) || placesById.get(state.from)?.island === placesById.get(state.destination)?.island) return null;
  if (usesPromenade(footPath(state.from,state.destination))) return null;
  const availableFrom = state.startsAt + enterSeconds * 1000;
  const availableUntil = state.endsAt - exitSeconds * 1000;
  const bestLegs = (id, reverse) => stations.map((station, index) => {
    const key = stationNode(station);
    const path = reverse ? footPath(key, id,true,ramp) : footPath(id, key,true,ramp);
    return { station, index, path, seconds: pathDistance(path) / feederSpeed };
  }).filter(leg => leg.path.length).sort((a, b) => a.seconds - b.seconds).slice(0, 2);
  let best = null;
  for (const out of bestLegs(state.from, false)) for (const back of bestLegs(state.destination, true)) {
    if (back.index === out.index) continue;
    const travel = (back.station.arrival - out.station.arrival + lap) % lap;
    const arrive = availableFrom + out.seconds * 1000;
    const phase = out.station.arrival * 1000;
    const cycle = Math.ceil((arrive - epoch - phase - (dwell - 1.1) * 1000) / (lap * 1000));
    const stationArrival = epoch + cycle * lap * 1000 + phase;
    const depart = stationArrival + dwell * 1000;
    // One open door with a waiting position on either side. Let the
    // outgoing passenger clear the sill before the first inward crossing.
    const used=booked?.get(depart)??0;
    const slot=arrive>stationArrival+1630 || (used&1) ? 1 : 0;
    if(used&(1<<slot))continue;
    const board = Math.max(arrive, stationArrival + (slot ? 2450 : 1480));
    const disembark = stationArrival + travel * 1000;
    const finish = disembark + 1000 + back.seconds * 1000;
    if (depart - board < 750 || finish > availableUntil || board - arrive > 10_000) continue;
    if (!best || finish < best.finish) best = { out, back, availableFrom, arrive, board, depart, disembark, finish, slot };
  }
  return best;
}

export function railPosition(trip, now, train, result) {
  const { out, back } = trip;
  if (now < trip.arrive) return { point: walkPosition(out.path, (now - trip.availableFrom) / (trip.arrive - trip.availableFrom), result), onboard: false };
  if (now < trip.board) {
    result.copy(out.path.at(-1));
    // Short connections may have no time to reach the lateral waiting
    // mark. Walk only as far as the return to the door permits.
    const reach=Math.min(now-trip.arrive,trip.board-now)/820;
    if(trip.slot!=null)result.lerp(stationGate(out.station).wait[trip.slot],Math.min(1,reach));
    return {point:result,onboard:false};
  }
  // Keep the booking clock intact while showing the walk through the
  // open gates. Only the part inside the train is hidden from the map.
  if (now < trip.board + 750) {
    const path = stationGate(out.station).crossing;
    const elapsed = now - trip.board;
    if (elapsed < 650) return { point: walkPosition(path, elapsed / 650, result), onboard: true, crossing: true };
    return { point: result.lerpVectors(path.at(-1), train, (elapsed - 650) / 100), onboard: true };
  }
  if (now < trip.disembark) return { point: result.copy(train), onboard: true };
  if (now < trip.disembark + 1000) {
    const path = stationGate(back.station).crossing;
    const elapsed = now - trip.disembark;
    if (elapsed < 300) return { point: result.lerpVectors(train, path.at(-1), elapsed / 300), onboard: true };
    return { point: walkPosition(path, (1000 - elapsed) / 700, result), onboard: true, crossing: true };
  }
  return { point: walkPosition(back.path, (now - trip.disembark - 1000) / (trip.finish - trip.disembark - 1000), result), onboard: false };
}
