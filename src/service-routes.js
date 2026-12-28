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
export const lostProperty = [-2.37, 1.66, 3.25];

// Sample the bend once, using a look-ahead roughly equal to the wheelbase.
// The return follows exactly the same wheel tracks in reverse.
const engineRoute = new THREE.CatmullRomCurve3(makePath(fireCourse)).getSpacedPoints(72);
const fireReturn = 19.375; // first 5/8 of the 31-second return shift
const workAt = makePath([drillPoint])[0].add(new THREE.Vector3(0,.06,.46));
const bayWork = engineRoute[0].clone().add(new THREE.Vector3(.735,.057,-.39));
const policeDesk = [-6.06, 1.65, 3.03];
const deskAisle = [deskX, 1.65, 2.89];
const policeDoor = [deskX, 1.68, 4.53];
const policeTurn = [-5.98, 1.68, 4.73];
const patrol = makePath([policeDesk, deskAisle, policeDoor, policeTurn, [-4.27, 1.68, 5.01], [-3.44, 1.68, 4.57], [-3.05, 1.68, 3.75], [-1.03, 1.68, 3.75]]);
const respond = makePath([[-1.03, 1.68, 3.75], [-1.52, 1.68, 3.60], [-2.18, 1.68, 3.38]]);
const backToDesk = makePath([[-2.18, 1.68, 3.38], [-3.05, 1.68, 3.75], [-4.42, 1.68, 4.89], policeTurn, policeDoor, deskAisle, policeDesk]);
const auxiliary = new THREE.Vector3();

export function serviceProgress(state, now) {
  return THREE.MathUtils.clamp((now - state.startsAt) / (state.endsAt - state.startsAt), 0, 1);
}

export function enginePosition(state, now, point, heading) {
  const t = (now - state.startsAt) / 1000;
  const u = state.phase === 'outbound' ? serviceProgress(state,now) :
    state.phase === 'drill' ? 1 : state.phase === 'return' ? 1 - t/fireReturn : 0;
  const fraction = THREE.MathUtils.smoothstep(u,0,1);
  walkPosition(engineRoute, fraction, point);
  walkPosition(engineRoute, fraction + .06, heading)
    .sub(walkPosition(engineRoute, fraction - .06, auxiliary)).normalize();
}

export function officerPosition(state, now, result) {
  const progress = serviceProgress(state, now);
  if (state.phase === 'patrol') return walkPosition(patrol, progress, result);
  if (state.phase === 'respond') return walkPosition(respond, progress, result);
  if (state.phase === 'assist') return result.copy(respond.at(-1));
  if (state.phase === 'return') return walkPosition(backToDesk, progress, result);
  return result.copy(patrol[0]);
}

// Seconds on the ground before departure / after docking. Reverse the
// same sequence to board again, so neither door opens while in motion.
function groundTime(state, now) {
  const t = (now - state.startsAt) / 1000, left = (state.endsAt - now) / 1000;
  if (state.phase === 'return') return Math.max(0, t - fireReturn);
  if (state.phase === 'standby') return left;
  if (state.phase === 'drill') return Math.min(t, left);
  return 0;
}

const ease = THREE.MathUtils.smoothstep;
export function engineMoving(state, now) {
  return state.phase==='outbound'||(state.phase==='return' && now-state.startsAt<fireReturn*1000);
}

export function fireDoor(state, now) {
  const t = groundTime(state, now);
  return ease(t,.06,.81) * (1 - ease(t,1.92,2.48));
}

export function firefighterRiding(state, now) {
  return groundTime(state,now) < 1.08;
}

export function firefighterPosition(state, now, result, heading) {
  enginePosition(state, now, result, heading);
  const t = groundTime(state,now);
  // Cab on the right, clear of the garage jamb and the marker cones.
  const side = .758 * ease(t,.38,1.53);
  result.x += heading.z*side + heading.x*.401;
  result.z += -heading.x*side + heading.z*.401;
  result.y += .057;
  return result.lerp(state.phase === 'drill' ? workAt : bayWork,ease(t,2.15,3.93));
}

const pulse = (t,a,b) => ease(t,a,a+.56)*(1-ease(t,b-.56,b));
export function dutyGesture(state, now, gesture) {
  const t=(now-state.startsAt)/1000;
  gesture.crouch=0;
  if(state.id==='fire') {
    const duty=groundTime(state,now), drill=state.phase==='drill';
    gesture.pitch=.29*ease(duty,3.8,4.6);
    gesture.reach=pulse(duty,4,6.9);
    gesture.lift=drill?ease(duty,7.2,7.8):pulse(duty,8.3,10.6);
    gesture.yaw=.22*gesture.lift;
  } else if(state.phase==='assist'){
    gesture.pitch=.38*pulse(t,0,12.5);
    gesture.crouch=pulse(t,7.7,9.5);
    gesture.reach=.46*ease(t,8.9,10);
  } else if(state.phase==='return')gesture.reach=.46;
  else if(state.phase==='desk'){
    gesture.pitch=.19*pulse(t,0,9);
    gesture.reach=.46+.54*ease(t,.1,.9)-ease(t,2.2,3.2)+.71*pulse(t,5.3,7.9);
  } else if(state.phase==='patrol')gesture.yaw=.43*Math.sin(.91*t);
}

export function dutyFacing(state, now, angle) {
  let target,weight;
  if(state.id==='fire'){
    const t=groundTime(state,now);
    weight=ease(t,3.7,4.4);
    target=state.phase==='drill'?Math.PI:-Math.PI/2;
  } else if(state.phase==='assist'||state.phase==='desk'){
    weight=ease(now-state.startsAt,0,680);
    // Turn before resuming patrol, keeping the carried bag beside the body.
    const turn=ease(now-state.endsAt,-1500,-100);
    target=state.phase==='assist'?2.79+2.32*turn:Math.PI/2-3.29*turn;
  } else return angle;
  return angle+weight*Math.atan2(Math.sin(target-angle),Math.cos(target-angle));
}

const floor=makePath([lostProperty])[0];
const counter=makePath([[-5.48,2.39,3.13]])[0];
export function positionCase(mesh,state,now,hand,angle) {
  const t=(now-state.startsAt)/1000;
  const desk=state.phase==='desk';
  // Link the handle to the same palm used by the umbrella, including
  // the primitive fallback. Set the bag down on the free end of the desk.
  const grip=desk?1-ease(t,.74,1.75):state.phase==='return'?1:
    state.phase==='assist'?ease(t,8.39,9.15):0;
  mesh.position.copy(desk?counter:floor);
  if(grip>0){
    auxiliary.copy(hand);
    auxiliary.y=Math.max(floor.y,auxiliary.y-.342);
    mesh.position.lerp(auxiliary,grip);
  }
  mesh.rotation.y=grip*Math.atan2(Math.sin(angle),Math.cos(angle));
  mesh.visible=!desk||t<10.5;
}
