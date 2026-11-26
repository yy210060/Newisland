import { Vector3 } from 'three';
import { villageResidents } from './citizens.js';
import { groundById } from './islands.js';
import { shopState } from './life-data.js';
import { buildingAccess, placesById } from './places.js';
import { walkPosition } from './routes.js';
import { villageShopPlan } from './village-layout.js';

const store = placesById.get('village-store');
const island = groundById.get(store.island);
const [storeX, storeZ] = store.local;
const { opening, goods, register, prep, stools } = villageShopPlan;
const byResident = new Map(villageResidents.map((resident, index) => [resident.id, index]));
const door = [0, buildingAccess(store).door[2] - storeZ];
const aisle = [0, -.34];
const path = points => points.map(([x, z, y = opening.floor]) => new Vector3(island.x + storeX + x, y, island.z + storeZ + z));
const station = (fixture, side) => fixture.x + side * .33;

const routes = villageResidents.map((resident, index) => {
  const side = index % 2 === 0 ? -1 : 1;
  const entering = [side * .18, 1.23];
  const browsingX = goods.x + (index % 3 - 1) * .54;
  const shelfAisle = [browsingX, aisle[1]];
  const browsing = [browsingX, goods.z + goods.depth * .5 + .37];
  const counterX = station(register, side);
  const cashierAisle = [counterX, .17];
  const customer = [counterX, register.z + register.depth * .5 + .40];
  const workSide = Math.floor(index / 5) % 2 === 0 ? -1 : 1;
  const prepX = station(prep, workSide), staffX = station(register, workSide);
  const stool = stools[index % stools.length];
  // Same-store handoffs use the porch instead of parking overlapping residents in the door.
  const porch = [[-1.47, 2.32], [-.73, 2.32], [.73, 2.32], [1.47, 2.32],
    [-1.17, 3], [.0, 3], [1.17, 3]][index % 7];
  return {
    enter: path([door, entering, aisle]),
    browse: path([aisle, shelfAisle, browsing]),
    queue: path([browsing, shelfAisle, aisle, [0, .17], cashierAisle, customer]),
    checkout: path([customer]),
    exit: path([customer, cashierAisle, [0, .17], [-entering[0], entering[1]], door]),
    work: path(resident.job.name === '村店備餐員'
      ? [door, entering, [0, .32], [prepX, .32], [prepX, prep.z - prep.depth * .5 - .41]]
      : [door, entering, [.15, .45], [.15, -1.10], [staffX, -1.10]]),
    hobby: path([door, entering, [stool[0], 1.18], stool]),
    porch: path([door, [0, porch[1], 1.70], [...porch, 1.70]])
  };
});

export function villageStorePosition(state, now, result) {
  const route = routes[byResident.get(state.id)];
  if (!route) return null;
  const duration = state.endsAt - state.startsAt;
  const elapsed = now - state.startsAt;
  if (state.phase === 'shop') {
    const { phase, progress } = shopState(state, now);
    const fraction = phase === 'browse' ? Math.min(1, progress / .69) : progress;
    walkPosition(route[phase], fraction, result);
    return phase === 'checkout' ? 'working' : 'ground';
  }
  if (state.phase === 'work' || state.phase === 'hobby') {
    const travel = Math.min(state.phase === 'work' ? 6500 : 5100, duration * .24);
    const approach = Math.min(1, elapsed / travel, (duration - elapsed) / travel);
    walkPosition(route[state.phase], approach, result);
    if (approach < 1) return 'ground';
    return state.phase === 'work' ? 'working' : 'sit';
  }
  if (state.from === state.destination && state.phase.startsWith('commute-')) {
    const travel = Math.min(5500, duration * .24);
    walkPosition(route.porch, Math.min(1, elapsed / travel, (duration - elapsed) / travel), result);
    return 'ground';
  }
  return null;
}
