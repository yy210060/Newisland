import * as THREE from 'three';
import { civicIslandId, groundById } from './islands.js';
import { buildingAccess, placesById } from './places.js';
import { walkPosition } from './routes.js';

const district = groundById.get(civicIslandId);
const makePath = points => points.map(([x, y, z]) => new THREE.Vector3(x + district.x, y, z + district.z));
const fire = placesById.get('fire');
const police = placesById.get('police');
const gateX = buildingAccess(fire).door[0];
const deskX = buildingAccess(police).door[0];

export const fireCourse = [
  [gateX, 1.69, fire.local[1] - .35],
  [gateX, 1.69, 4.65],
  [gateX, 1.69, 5.22],
  [2.80, 1.69, 5.76],
  [2.24, 1.69, 6.40],
  [1.24, 1.69, 7.05],
  [.13, 1.69, 7.18]
];
export const drillPoint = [-1.05, 1.69, 7.30];
export const lostProperty = [-2.46, 1.66, 3.20];

const engineRoute = makePath(fireCourse);
const returnRoute = [...engineRoute].reverse();
const bay = engineRoute[0];
const incident = engineRoute.at(-1);
const workAt = makePath([drillPoint])[0];
const drillExit = incident.clone().lerp(workAt, .37).add(new THREE.Vector3(0, 0, .67));
const bayExit = bay.clone().add(new THREE.Vector3(0, 0, 1.07));
const policeDesk = [deskX, 1.68, 2.66];
const policeDoor = [deskX, 1.68, 4.37];
const policeTurn = [-5.98, 1.68, 4.73];
const patrol = makePath([policeDesk, policeDoor, policeTurn, [-4.27, 1.68, 5.01], [-3.44, 1.68, 4.57], [-3.05, 1.68, 3.75], [-1.03, 1.68, 3.75]]);
const respond = makePath([[-1.03, 1.68, 3.75], [-1.52, 1.68, 3.60], [-2.18, 1.68, 3.38]]);
const backToDesk = makePath([[-2.18, 1.68, 3.38], [-3.05, 1.68, 3.75], [-4.42, 1.68, 4.89], policeTurn, policeDoor, policeDesk]);
const auxiliary = new THREE.Vector3();

export function serviceProgress(state, now) {
  return THREE.MathUtils.clamp((now - state.startsAt) / (state.endsAt - state.startsAt), 0, 1);
}

export function enginePosition(state, now, point, heading) {
  let progress = serviceProgress(state, now);
  let path = engineRoute;
  if (state.phase === 'return') {
    progress = Math.min(1, progress * 1.6);
    path = returnRoute;
  } else if (state.phase === 'drill') progress = 1;
  else if (state.phase !== 'outbound') progress = 0;
  walkPosition(path, progress, point);
  // The engine backs into its bay along the same clear track.
  const parameter = path === returnRoute ? 1 - progress : progress;
  walkPosition(engineRoute, Math.min(1, parameter + .009), heading)
    .sub(walkPosition(engineRoute, Math.max(0, parameter - .009), auxiliary)).normalize();
}

export function officerPosition(state, now, result) {
  const progress = serviceProgress(state, now);
  if (state.phase === 'patrol') return walkPosition(patrol, progress, result);
  if (state.phase === 'respond') return walkPosition(respond, progress, result);
  if (state.phase === 'assist') return result.copy(respond.at(-1));
  if (state.phase === 'return') return walkPosition(backToDesk, progress, result);
  return result.copy(patrol[0]);
}

export function firefighterPosition(state, now, result, heading) {
  if (state.phase === 'drill') {
    const progress = serviceProgress(state, now);
    return result.copy(drillExit).lerp(workAt, Math.min(1, progress * 8, (1 - progress) * 8));
  }
  if (state.phase === 'standby') return result.copy(bayExit);
  enginePosition(state, now, result, heading);
  return result;
}
