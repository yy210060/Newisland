import { walkingRate } from './walking-animation.js';
import * as THREE from 'three';
import { groundById } from './islands.js';
import { pathDistance, walkPosition } from './routes.js';
import { buildingAccess, placesById } from './places.js';
import { beachHeight, beachEntry, waterEntry } from './beach.js';
import { villageStorePosition } from './village-store.js';

import { products, shopState } from './life-data.js';

const shoppingPaths = new Map();
const villagePaths = new Map();

function villageActivity(place, state, island, index, progress, result) {
  const key = place.id + ':' + index % 2;
  if (!villagePaths.has(key)) {
    const [x, y, z] = buildingAccess(place).door;
    const side = index % 2 === 0 ? 1 : -1;
    const path = [[x, z], [x, z + .52], [x + side * place.size[0] * .24, z + .51]];
    villagePaths.set(key, path.map(([atX, atZ]) => new THREE.Vector3(island.x + atX, y, island.z + atZ)));
  }
  const path = villagePaths.get(key);
  const approach = Math.min(1, progress / .23, (1 - progress) / .23);
  walkPosition(path, approach, result);
  if (approach < 1) return 'ground';
  if (state.phase === 'shop' || state.phase === 'work') return 'working';
  return place.id === 'village-hall' ? 'read' : 'ground';
}

function shoppingPath(place, product) {
  if (shoppingPaths.has(product)) return shoppingPaths.get(product);
  const island = groundById.get(place.island);
  const [x, z] = place.local, [w, d] = place.size;
  const { door, lobby } = buildingAccess(place);
  const shelf = Math.max(0, products.findIndex(item => item.name === product));
  const center = [x - w * .3, 1.66, z + .10];
  const display = [x + w * [-.23, .04, .30, .30][shelf], 1.66, z - d * .17];
  const aisle = [display[0], 1.66, z + .38];
  const queue = [x - w * .13, 1.66, z + d * .39];
  const register = [x + w * .095, 1.66, z + d * .39];
  const paths = {
    enter: [door, lobby, center],
    browse: [center, aisle, display],
    queue: [display, aisle, queue, register],
    checkout: [register],
    exit: [register, queue, lobby, door]
  };
  for (const phase of Object.keys(paths)) paths[phase] = paths[phase].map(([px, py, pz]) => new THREE.Vector3(island.x + px, py, island.z + pz));
  shoppingPaths.set(product, paths);
  return paths;
}

const seated = new Set(['park', 'garden', 'school', 'hospital', 'market', 'office']);
const shorePath = [0, 0.15, 0.85, 1];
const terminal = placesById.get('airport');
const terminalIsland = groundById.get(terminal.island);
const terminalPaths = Array.from({ length: 6 }, (_, seat) => {
  const [x, z] = terminal.local;
  const [w] = terminal.size;
  const row = seat < 3 ? -1 : 1;
  const seatX = row * w * .28 + (seat % 3 - 1) * .32;
  const { door, lobby } = buildingAccess(terminal);
  return [door, lobby, [x + seatX, 1.63, z + .18], [x + seatX, 1.63, z - .32]]
    .map(([px, py, pz]) => new THREE.Vector3(terminalIsland.x + px, py, terminalIsland.z + pz));
});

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
      const path = shoppingPath(place, state.product)[shop.phase];
      let fraction = shop.progress;
      if (shop.phase === 'queue') {
        const queuePosition = 1 - path[2].distanceTo(path[3]) / pathDistance(path);
        fraction = shop.progress >= .79 ? queuePosition + (shop.progress - .79) / .21 * (1 - queuePosition)
          : Math.min(1, shop.progress / .53) * queuePosition;
      }
      walkPosition(path, fraction, result);
      return shop.phase === 'checkout' ? 'working' : 'ground';
    }
    const anchor = buildingAccess(place).room;
    result.set(island.x + anchor[0] + .22, 1.66, island.z + z + place.size[1] * .12);
    return 'working';
  }
  if (place.id === 'airport') {
    const arrival = Math.min(progress / .25, (1 - progress) / .25, 1);
    walkPosition(terminalPaths[index % terminalPaths.length], arrival, result);
    return arrival === 1 ? 'sit' : 'ground';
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
    const rise = Math.sin(progress * Math.PI);
    result.set(island.x + x, 1.7 + rise * .29, island.z + z + place.size[1] / 2 + 1.5 * (1 - rise));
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
  const sitting = seated.has(place.id) && progress > .20 && progress < .82;
  if (sitting && (place.id === 'park' || place.id === 'garden')) {
    result.set(island.x + x + (index % 2 ? 1 : -1) * place.size[0] * .26, 1.72, island.z + z + .77);
    return place.id === 'garden' ? 'read' : 'sit';
  }
  const activityAngle = seconds * walkingRate * (place.id === 'fire' ? 1.3 : .63) + index;
  const edge = place.id === 'park' || place.id === 'garden' || place.id === 'office' ? .15 : .40;
  const walk = sitting ? 0 : .53;
  const seat = ((index % 3) - 1) * .60;
  result.set(island.x + x + seat + Math.cos(activityAngle) * walk, 1.72,
    island.z + z + place.size[1] * edge + Math.sin(activityAngle) * walk);
  if (sitting) return 'sit';
  if (place.id === 'harbor' || place.id === 'fire') return 'working';
  return 'ground';
}
