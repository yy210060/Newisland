import {trailWalk} from './trail-lookout.js';
import { civicVisit } from './civic-access.js';
import {levelFor} from './terraces.js';
import { schoolSeating, seatsFor } from './seat-layout.js';
import { walkingRate } from './walking-animation.js';
import * as THREE from 'three';
import { groundById } from './islands.js';
import { pathDistance, walkPosition } from './routes.js';
import { buildingAccess, placesById } from './places.js';
import { beachHeight, beachEntry, waterEntry } from './beach.js';
import { villageStorePosition } from './village-store.js';

import { residents } from './citizens.js';
import { products, shopState } from './life-data.js';

const shoppingPaths = new Map();
const villagePaths = new Map();
const workstations = new Map();
const locations = new Map();
for (const person of residents) {
  for (const [phase, site] of [['work', person.job.at], ['hobby', person.hobby]]) {
    const key = phase + ':' + site;
    const slot = locations.get(key) ?? 0;
    workstations.set(phase + ':' + person.id, slot);
    locations.set(key, slot + 1);
  }
}
const entrance = new THREE.Vector3();
const lobby = new THREE.Vector3();

function villageActivity(place, state, island, index, progress, result) {
  const slot = workstations.get(state.phase + ':' + state.id) ?? index % 2;
  const key = place.id + ':' + state.phase + ':' + slot;
  if (!villagePaths.has(key)) {
    const [x, y, z] = buildingAccess(place).door;
    const row = state.phase === 'work' ? .48 : 1.22;
    const offset = (slot - (state.phase === 'work' ? 1.5 : 2)) * .68;
    const path = [[x, z], [x, z + row], [x + offset, z + row]];
    villagePaths.set(key, path.map(([atX, atZ]) => new THREE.Vector3(island.x + atX, y, island.z + atZ)));
  }
  const path = villagePaths.get(key);
  // Long shifts used to spend up to 32 seconds covering one shopfront.
  const fraction = state.phase==='work' ? Math.min(.23, 4100/(state.endsAt-state.startsAt)) : .23;
  const approach = Math.min(1, progress / fraction, (1 - progress) / fraction);
  walkPosition(path, approach, result);
  if (approach < 1) return 'ground';
  if (state.phase === 'shop' || state.phase === 'work') return 'working';
  return 'ground';
}

function shoppingPath(place, product, lane) {
  const key = product + ':' + lane;
  if (shoppingPaths.has(key)) return shoppingPaths.get(key);
  const island = groundById.get(place.island);
  const [x, z] = place.local, [w, d] = place.size;
  const { door, lobby } = buildingAccess(place);
  const shelf = Math.max(0, products.findIndex(item => item.name === product));
  const center = [x - w * .3, 1.66, z + .10];
  const display = [x + w * [-.23, .04, .30, .30][shelf], 1.66, z - d * .17];
  const aisle = [display[0], 1.66, z + .38];
  // Approach from the open end of the counter, never across the cashiers.
  const approach = [Math.min(display[0], x - w * .15), 1.66, z + 1.31];
  const queue = [x - w * .13 - lane * .67, 1.66, z + d * .40];
  const register = [x + .43 + lane * .84, 1.66, z + d * .40];
  const paths = {
    enter: [door, lobby, center],
    browse: [center, aisle, display],
    queue: [display, approach, queue, register],
    checkout: [register],
    exit: [register, queue, lobby, door]
  };
  for (const phase of Object.keys(paths)) paths[phase] = paths[phase].map(([px, py, pz]) => new THREE.Vector3(island.x + px, py, island.z + pz));
  shoppingPaths.set(key, paths);
  return paths;
}

const shorePath = [0, 0.15, 0.85, 1];
const seats = new Map();
const standingPaths = new Map();
// Walk straight through the door before turning into the cross aisle.
function insideTurn(place, door, lobby, lane) {
  const z=lobby[2]-(place.id==='school'?.26:.15);
  const points=[[door[0],lobby[1],z]];
  if (Math.abs(lane-door[0])>.001) points.push([lane,lobby[1],z]);
  return points;
}
// A free desk aisle or waiting spot, including space for a wheelchair.
// Start at the actual raised entrance and return along the same route.
function indoorAisle(place, door, lobby, person, phase) {
  const [x,z] = place.local, y = lobby[1];
  const slot = workstations.get(phase + ':' + person.id);
  if (place.id === 'school') {
    // Observers stand in separate bays, with the accessible bay nearest the door.
    const bays = [[-.14,-.19],[.14,-.33],[-.427,-.30],[.427,-.30],[-.14,-.86],[.14,-1.07]];
    const [column,depth] = bays[person.usesWheelchair ? 0 : slot % bays.length];
    const lane = x + column * place.size[0];
    return [door, ...insideTurn(place,door,lobby,lane), [lane, y, z + depth]];
  }
  if (place.id === 'hospital') {
    return [door, ...insideTurn(place,door,lobby,x-.48), [x - .48, y, z + (phase === 'work' ? -.91 : .38)]];
  }
  if (place.id === 'campus') return [door, lobby, [x, y, z + (person.usesWheelchair ? -.74 : .51)]];
}

for (const place of placesById.values()) {
  const available = place.id === 'school' ? schoolSeating(place.size[0]).residents : seatsFor(place.id, ...place.size);
  if (!available.length && place.id !== 'campus') continue;
  const island = groundById.get(place.island);
  const { door, lobby } = buildingAccess(place);
  const [x,z] = place.local;
  const world = ([px,py,pz]) => new THREE.Vector3(island.x + px, py, island.z + pz);
  // Give visitors priority and keep wheelchair users off fixed seats.
  for (const phase of ['hobby', 'work']) {
    const people = residents.filter(p => (phase === 'hobby' ? p.hobby : p.job.at) === place.id);
    for (const person of people) {
      if (person.usesWheelchair || !available.length) {
        const points = indoorAisle(place, door, lobby, person, phase);
        if (points) standingPaths.set(phase + ':' + person.id, { site: place.id, path: points.map(world) });
        continue;
      }
      const [sx, sz, facing] = available.shift();
      const y = place.interior ? lobby[1] : levelFor(place.id) ? door[1] : 1.66;
      const points = [door];
      // Enter from an aisle, never through the chair back or the desktop.
      const desk = ['school', 'market', 'office'].includes(place.id);
      const seatApproach = { school:.025, hospital:.43 };
      const entryZ = z + sz + facing * (seatApproach[place.id] ?? (desk ? .11 : .30));
      if (place.id === 'school' && facing === 1) {
        points.push(...insideTurn(place,door,lobby,x+sx));
      } else if (desk) {
        const aisle = place.id === 'school' ? (sx > 0 ? .14 : -.14) * place.size[0]
          : place.id === 'market' ? Math.sign(sx) * (Math.abs(sx) > place.size[0] * .34 ? .46 : .21) * place.size[0]
          : Math.sign(sx) * .47;
        if (place.id === 'school') points.push(...insideTurn(place,door,lobby,x+aisle));
        else points.push([x + aisle, y, door[2] - .45]);
        points.push([x + aisle, y, entryZ]);
      } else if (place.id === 'hospital') {
        points.push(...insideTurn(place,door,lobby,x-.48), [x - .48, y, entryZ]);
      } else if (place.interior) points.push(lobby);
      else points.push([x - place.size[0] * .43, y, door[2]], [x - place.size[0] * .43, y, entryZ - .16]);
      points.push([x + sx, y, entryZ], [x + sx, y, z + sz + facing * .045]);
      seats.set(phase + ':' + person.id, { site: place.id, facing, path: points.map(world) });
    }
  }
}

export function seatProgress(state, now) {
  const elapsed = Math.min(now - state.startsAt, state.endsAt - now);
  const approach = Math.min(5000, (state.endsAt - state.startsAt) * .24);
  return elapsed - approach;
}

export function seatOf(state) {
  const seat = seats.get(state.phase + ':' + state.id);
  return seat?.site === state.destination ? seat : null;
}

function waterActivity(state, time, progress, place, island, result) {
  const [x] = place.local;
  const water = progress > shorePath[1] && progress < shorePath[2];
  const intoWater = Math.min(progress / shorePath[1], (1 - progress) / shorePath[1], 1);
  const row = state.hobby === '划小艇';
  const angle = (progress - .15) / .70 * Math.PI * 2;
  const wave = water ? Math.sin(angle / 2) ** 2 : 0;
  const z = THREE.MathUtils.lerp(beachEntry, waterEntry, intoWater);
  result.set(island.x + x + (row ? 1.42 : -1.20) * intoWater + wave * Math.sin(angle) * .30,
    beachHeight(z) + wave * ((row ? .28 : .02) + Math.sin(time * 2.7) * .035),
    island.z + z + wave * 1.8);
  return water ? row ? 'row' : 'swim' : 'ground';
}

export function dailyPosition(state, seconds, now, transit, index, result) {
  if (state.destination === 'fire' && (state.phase === 'work' || state.phase === 'hobby')) {
    const pose = civicVisit(state, now, result, walkPosition);
    if (pose) return pose;
  }
  const seat = seatOf(state);
  const standing = standingPaths.get(state.phase + ':' + state.id);
  if (seat || standing && standing.site === state.destination) {
    const time = seatProgress(state, now);
    const approach = Math.min(5000, (state.endsAt - state.startsAt) * .24);
    walkPosition((seat ?? standing).path, 1 + time / approach, result);
    if (time < 0 || !seat) return 'ground';
    return seat.site === 'garden' ? 'read' : 'sit';
  }
  const pose = activityPosition(state, seconds, now, transit, index, result);
  if (!pose || state.phase === 'shop' || state.destination === 'airport' ||
      state.destination.startsWith('village-') || pose === 'wheel') return pose;
  const place = placesById.get(state.destination);
  const island = groundById.get(place.island);
  const elapsed = Math.min(now - state.startsAt, state.endsAt - now);
  const duration = Math.min(place.id === 'wheel' ? 1800 : 3500, (state.endsAt - state.startsAt) * .15);
  if (elapsed >= duration) return pose;
  const access = buildingAccess(place);
  const world = (point, [x,y,z]) => point.set(island.x + x, y, island.z + z);
  world(entrance, access.door);
  const t = Math.max(0, elapsed / duration);
  if (place.interior && access.lobby) {
    world(lobby, access.lobby);
    if (t < .35) result.lerpVectors(entrance, lobby, t / .35);
    else result.lerp(lobby, (1 - t) / .65);
  } else result.lerp(entrance, 1 - t);
  return 'ground';
}

function activityPosition(state, seconds, now, transit, index, result) {
  if (state.destination === 'village-store') return villageStorePosition(state, now, result);
  if (!['work', 'hobby', 'shop'].includes(state.phase)) return null;
  const place = placesById.get(state.destination);
  const island = groundById.get(place?.island);
  if (!island) return null;
  const progress = THREE.MathUtils.clamp((now - state.startsAt) / (state.endsAt - state.startsAt), 0, 1);
  const [x, z] = place.local;
  if (place.model.startsWith('village-')) return villageActivity(place, state, island, index, progress, result);
  if (place.id === 'tower') {
    const shop = shopState(state, now);
    if (shop) {
      const path = shoppingPath(place, state.product, state.checkoutLane ?? 0)[shop.phase];
      let fraction = shop.progress;
      if (shop.phase === 'queue') {
        const queuePosition = 1 - path[2].distanceTo(path[3]) / pathDistance(path);
        fraction = shop.progress >= .79 ? queuePosition + (shop.progress - .79) / .21 * (1 - queuePosition)
          : Math.min(1, shop.progress / .53) * queuePosition;
      }
      walkPosition(path, fraction, result);
      return shop.phase === 'checkout' ? 'working' : 'ground';
    }
    const station = workstations.get('work:' + state.id) ?? 0;
    result.set(island.x + x + (station - 3) * .84, 1.66, island.z + z + .99);
    return 'working';
  }
  if (place.id === 'beach') return waterActivity(state, seconds, progress, place, island, result);
  if (place.id === 'wheel') {
    const duration = (state.endsAt - state.startsAt) / 1000;
    const elapsed = progress * duration;
    const queuing = Math.min(3, duration * .10);
    const boarding = transit.wheelDoor?.(seconds - elapsed + queuing);
    result.set(island.x + x, 1.73, island.z + z + .96);
    if (boarding) {
      const enters = queuing + boarding.delay;
      const leaves = enters + boarding.lap;
      if (leaves + 1 < duration && elapsed >= enters && elapsed < leaves) {
        result.copy(transit.wheelCar(boarding.index));
        return 'wheel';
      }
    }
    return 'ground';
  }
  if (place.id === 'lookout') {
    const [height, offset] = trailWalk(progress);
    result.set(island.x + x, height, island.z + z + offset);
    return 'ground';
  }
  if (place.id === 'fire') {
    const [doorX, , doorZ] = buildingAccess(place).door;
    result.set(island.x + doorX + (state.phase === 'work' ? 2.35 : -1.09), 1.70,
      island.z + doorZ + (state.phase === 'work' ? -1.51 : -.21));
    return 'working';
  }
  if (place.id === 'court') {
    const shot = progress % .2 > .14;
    result.set(island.x + x + Math.sin(progress * 12) * (shot ? .3 : .85), 1.76, island.z + z + Math.cos(progress * 9) * .7);
    return shot ? 'shot' : 'dribble';
  }
  const activityAngle = seconds * walkingRate * (place.id === 'fire' ? 1.3 : .63) + index;
  const edge = place.id === 'park' || place.id === 'garden' || place.id === 'office' ? .15 : .40;
  const walk = .53;
  const seat = ((index % 3) - 1) * .60;
  result.set(island.x + x + seat + Math.cos(activityAngle) * walk, 1.72+levelFor(place.id),
    island.z + z + place.size[1] * edge + Math.sin(activityAngle) * walk);
  if (place.id === 'harbor' || place.id === 'fire') return 'working';
  return 'ground';
}
