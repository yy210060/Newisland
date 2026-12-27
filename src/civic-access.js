import { Vector3 } from 'three';
import { groundById } from './islands.js';
import { buildingAccess, placesById } from './places.js';

const fire = placesById.get('fire'), police = placesById.get('police');
const island = groundById.get(fire.island);
export const west = police.local[0] + police.size[0]/2, east = fire.local[0] - fire.size[0]/2;
export const deck = buildingAccess(fire, 1).room[1], axis = 2.28;
export const carX = east - .73, carZ = axis + 1.27, ground = 1.65;
const world = ([x,y,z]) => new Vector3(x + island.x, y, z + island.z);
export const civicLiftBase = world([carX, ground, carZ]);

// Approach from outside the western jamb of the apparatus bay. At the
// upper stop, passengers go straight through to the clear centre aisle.
const door = buildingAccess(fire).door;
const corner = [east - .19, ground, door[2] + .07];
const lobby = [carX, ground, carZ + 1.19];
const approach = [door, corner, lobby, [carX,ground,carZ]].map(world);
const checkIn = [door, corner, [carX - 1.08, ground, carZ + 1.40]].map(world);
const boarding = [checkIn.at(-1), approach[2], civicLiftBase];
const top = [carX,deck,carZ];
const crossing = end => [top, [carX,deck,axis], [end,deck,axis]].map(world);
const dispatch = crossing(west - .51), courtyard = crossing(.32);

// Deliveries and full drills cross to the police briefing room. Shorter
// visits after parking use the garden check-in point. No changes to the clock, wage or commute endpoints.
export function civicVisit(state, now, point, walkPosition) {
  const duration = (state.endsAt - state.startsAt)/1000;
  if (duration < 10.6) return null;
  const elapsed = Math.max(0, Math.min(duration, (now - state.startsAt)/1000));
  const delivery = state.phase === 'work' && duration >= 12 && duration < 23;
  const full = duration >= 23 || delivery;
  const briefing = !full && state.phase === 'hobby' && duration >= 15.5;
  // Briefing visitors register to one side while the outgoing shift leaves.
  const delay = briefing ? 6.5 : 0;
  const remaining = duration - elapsed;
  const t = Math.min(elapsed - delay, remaining);
  const inbound = elapsed - delay <= remaining;
  if (briefing && inbound && t < 0) {
    walkPosition(checkIn, elapsed/2.3, point);
    return elapsed < 2.3 ? 'ground' : 'working';
  }
  const reach = delivery ? 1.37 : full ? 3.1 : briefing ? 1.88 : 2.05;
  const lift = delivery ? 1.24 : full ? 2.12 : 1.33;
  if (t < reach) {
    walkPosition(briefing && inbound ? boarding : approach, t/reach, point);
    return 'ground';
  }
  if (t < reach + lift) {
    const u = Math.max(0, Math.min(1, ((t - reach)/lift - .12)/.76));
    point.copy(civicLiftBase);
    point.y += (deck - ground) * u*u*(3 - 2*u);
    return 'ground';
  }
  const path = full ? dispatch : courtyard;
  const crossingTime = full ? Math.min(8.6, duration/2 - reach - lift - .12) : briefing ? 1.46 : 1.9;
  const time = (t - reach - lift)/crossingTime;
  walkPosition(path, time, point);
  return time >= 1 ? 'working' : 'ground';
}

// Hide passengers with the exterior when either station is cut away.
export function onCivicLink(point) {
  const x = point.x - island.x, z = point.z - island.z;
  return (point.y > ground + .03 && Math.abs(z-axis) <= .68 && x >= west - .8 && x <= east) ||
    (Math.abs(z-carZ) <= .665 && Math.abs(x-carX) <= .69);
}
