import { benchVisit } from './pet-activities.js';
import { MathUtils, Vector3 } from 'three';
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
  // Stable paw preference and tempo. Alternate the listening and shaking
  // finishes without changing the route or depending on the frame rate.
  const character=index>>1, paw=character%2 ? -1 : 1;
  const tempo=[1,.91,1.12,.96,1.06,.86][character%6];
  let sequence=character, looks=character;
  const ahead=new Vector3();

  // The dog runs a few extra steps along the existing walk. Only the leaf
  // can drift sideways. Velocities and paw phases follow distance travelled.
  function gust(dt) {
    const leaf=update.leaf;
    if(!leaf)return;
    leaf.elapsed+=dt;
    const t=leaf.elapsed, chase=t-leaf.launch;
    if(chase>=2.74){update.leaf=null;return;}
    leaf.weight=MathUtils.smoothstep(t,0,.38)*(1-MathUtils.smoothstep(chase,2.27,2.74));
    leaf.spin=t*5.8+paw;
    const gap=1.03+.29*Math.cos(t*3.1)+.66*MathUtils.smoothstep(chase,1.8,2.68);
    const target=walkPosition(loop,((travel+gap)%length)/length,leaf.point);
    const angle=Math.atan2(target.x-point.x,target.z-point.z);
    const drift=.21*Math.sin(4.6*t);
    target.x+=drift*Math.cos(angle);
    target.z-=drift*Math.sin(angle);
    target.y+=.17+.35*Math.abs(Math.cos(3.7*t))+.65*(1-leaf.weight);
  }

  const initial = visit ? Math.max(0,visit.distance-2.8)/length : (index*.095)%1;
  const point = walkPosition(loop, initial);
  let previous = 0, velocity = 0, travel = initial * length;
  let stopIn = 4 + index % 5, rest = 0, route = null, routeLength = 0;
  let readyAt = 0, destination, following = false;

  function along(path, distance, dt, halt) {
    const chase=update.leaf && update.leaf.elapsed>update.leaf.launch;
    const target = halt ? 0 : Math.min(chase ? speed*1.42 : speed, Math.sqrt(2.2 * Math.max(0, distance)));
    velocity += Math.max(-dt * 1.8, Math.min(dt * 1.8, target - velocity));
    const walked = Math.min(distance, velocity * dt);
    return walked;
  }

  function update(seconds, owner, wait, result, sheltered=false, sun=null) {
    const dt = Math.max(0, Math.min(.08, seconds - previous));
    previous = seconds;
    if(owner || sheltered)update.leaf=null;
    if (!dt) return result.copy(point);
    if (update.activity?.name==='bench') {
      const action=update.activity;
      // Always finish the descent when the weather or companion changes.
      action.elapsed=Math.min(action.duration,action.elapsed+dt);
      visit.sample(action,point);
      if(action.elapsed>=action.duration) update.activity=null;
      return result.copy(point);
    }
    // Lower a raised paw before chasing a newly assigned companion.
    const action=update.activity;
    if(action && (owner || action.release!=null || sheltered && !action.sheltered || action.bask && !sun)) {
      action.release=Math.max(0,(action.release??1)-dt/.39);
      if(action.release>0)return result.copy(point);
      update.activity=null;
      rest=0;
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
        update.activity={name:'bench',elapsed:0,duration:visit.duration,paw,tempo};
        visit.sample(update.activity,point);
      } else if (stopIn < .012) {
        velocity = 0;
        const [name,duration]=actions[sequence++%actions.length];
        const cue=sheltered ? null : name==='look' ? (looks++%2?'shake':'listen') :
          name==='stretch' ? 'knead' : name==='sniff' ? 'track' : null;
        const bask=!sheltered && name==='stretch' && sun?.y>.1;
        rest = sheltered ? 1.2 : (bask?6.9:cue==='listen'?2.18:duration)/tempo;
        update.activity={name:sheltered?'look':name,elapsed:0,duration:rest,paw,tempo,cue,sheltered};
        if(bask){
          walkPosition(loop,((travel+.15)%length)/length,ahead);
          const heading=Math.atan2(ahead.x-point.x,ahead.z-point.z);
          const offset=Math.atan2(sun.x,sun.z)-heading;
          update.activity.bask=true;
          update.activity.sunYaw=.42*Math.sin(offset);
        }
        if(!sheltered && name==='play')update.leaf={elapsed:0,launch:rest,point:new Vector3()};
      }
    }
    gust(dt);
    return result.copy(point);
  }
  return update;
}
