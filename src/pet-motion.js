import { benchVisit } from './pet-activities.js';
import { Vector3 } from 'three';
import { groundById } from './islands.js';
import { joinedFootRoute, pathDistance, walkLoop, walkPosition } from './routes.js';
import { petDestination } from './terrace-motion.js';

function districtAt(point) {
  let best, distance = Infinity;
  for (const island of groundById.values()) {
    const d = Math.hypot(point.x - island.x, point.z - island.z);
    if (d < distance && d < island.radius * 1.24) {
      best = island.id;
      distance = d;
    }
  }
  return best;
}

export function createPetMovement(pet, index) {
  const loop = walkLoop(pet.island);
  const length = pathDistance(loop);
  const speed = pet.kind === 'cat' ? .71 : 1.02;
  const visit = pet.island==='children' && pet.kind==='cat' && benchVisit(loop);
  const actions = pet.kind==='cat' ? [['stretch',2.6],['groom',3.5],['look',1.7]]
    : [['sniff',2.6],['play',2.5],['nap',5.8],['look',1.6]];
  let sequence=index>>1;
  const initial = visit ? Math.max(0,visit.distance-2.8)/length : (index*.095)%1;
  const point = walkPosition(loop, initial);
  let previous = 0, velocity = 0, travel = initial * length;
  let stopIn = 4 + index % 5, rest = 0, route = null, routeLength = 0;
  let readyAt = 0, destination, following = false;

  function along(path, distance, dt, halt) {
    const target = halt ? 0 : Math.min(speed, Math.sqrt(2.2 * Math.max(0, distance)));
    velocity += Math.max(-dt * 1.8, Math.min(dt * 1.8, target - velocity));
    const walked = Math.min(distance, velocity * dt);
    return walked;
  }

  function update(seconds, owner, wait, result, sheltered=false) {
    const dt = Math.max(0, Math.min(.08, seconds - previous));
    previous = seconds;
    if (!dt) return result.copy(point);
    if (update.activity?.name==='bench') {
      const action=update.activity;
      // Always finish the descent when the weather or companion changes.
      action.elapsed=Math.min(action.duration,action.elapsed+dt);
      visit.sample(action,point);
      if(action.elapsed>=action.duration) update.activity=null;
      return result.copy(point);
    }
    if (owner || following) {
      rest=0;
      update.activity=null;
      if (owner) owner = petDestination(owner);
      if (owner && !wait && seconds >= readyAt && (route?.returning || !destination || owner.distanceToSquared(destination) > 1.1)) {
        readyAt = seconds + .72;
        const from = districtAt(point), to = districtAt(owner);
        const next = from && to && joinedFootRoute(from, point.clone(), to, owner);
        if (next?.length > 1) {
          route = next;
          routeLength = pathDistance(route);
          travel = 0;
          destination = owner.clone();
          following = true;
        }
      }
      if (owner && route && !route.returning) {
        const remaining = Math.max(0, routeLength - travel - .65);
        travel += along(route, remaining, dt, wait || remaining < .025);
        walkPosition(route, Math.min(1, travel / routeLength), point);
      } else {
        if (!owner && following) {
          const home = !route?.returning && joinedFootRoute(districtAt(point), point.clone(), pet.island, loop[0]);
          if (home?.length > 1) {
            velocity = 0;
            route = home;
            route.returning = true;
            routeLength = pathDistance(route);
            travel = 0;
          }
          // Bridges have no island anchor. Retrace the approach until there
          // is a valid route home instead of stopping in mid-crossing.
          if (route && !route.returning && travel > 0) {
            travel -= along(route, travel, dt, false);
            walkPosition(route, travel / routeLength, point);
          }
          if (route?.returning) {
            travel += along(route, routeLength - travel, dt, false);
            walkPosition(route, travel / routeLength, point);
            if (routeLength - travel < .015) {
              following = false;
              route = null;
              destination = null;
              travel = 0;
            }
          }
        }
      }
      return result.copy(point);
    }

    if (rest > 0) {
      rest -= dt;
      update.activity.elapsed+=dt;
      if (rest <= 0) {
        stopIn = 5 + (index * 3 + Math.floor(seconds)) % 5;
        update.activity=null;
      }
    } else if (length > 0) {
      const approach=visit && !sheltered && travel<visit.distance ? visit.distance-travel : Infinity;
      const walked = along(loop, Math.min(stopIn,approach), dt, false);
      stopIn -= walked;
      travel = (travel + walked) % length;
      walkPosition(loop, travel / length, point);
      if (approach-walked < .001) {
        velocity = 0;
        travel=visit.distance;
        stopIn=5;
        update.activity={name:'bench',elapsed:0,duration:visit.duration};
        visit.sample(update.activity,point);
      } else if (stopIn < .012) {
        velocity = 0;
        const [name,duration]=actions[sequence++%actions.length];
        rest = sheltered ? 1.2 : duration;
        update.activity={name:sheltered?'look':name,elapsed:0,duration:rest};
      }
    }
    return result.copy(point);
  }
  return update;
}
