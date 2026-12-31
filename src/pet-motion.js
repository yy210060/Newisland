import {createCarerTrip} from './carer-trips.js';
import {lapDuration,lapStart,sampleLap,sitOutside,pettingStep} from './cat-lap.js';
import {createCatExcursion} from './cat-excursion.js';
import {taipeiHour} from './venue-clock.js';
import {readyClock,soloClock,teaStop,parting,carerWindow,afterTrip,carerWalk} from './carer-walk.js';
import {gardenCat,petHome} from './pet-home.js';
import {gardenLoop,verandaVisit} from './cat-routine.js';
import { benchVisit } from './pet-activities.js';
import { MathUtils, Vector3 } from 'three';
import { groundById } from './islands.js';
import { joinedFootRoute, pathDistance, walkLoop, walkPosition } from './routes.js';
import { petDestination } from './terrace-motion.js';
import { localApproach, petRecognition } from './pet-recognition.js';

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
  const homeIsland=petHome(pet);
  const loop = pet.id===gardenCat?gardenLoop():walkLoop(homeIsland);
  const length = pathDistance(loop);
  const speed = pet.kind === 'cat' ? .71 : 1.02;
  const garden=pet.id===gardenCat&&pet.kind==='cat';
  const visit = garden?verandaVisit():pet.island==='children' && pet.kind==='cat' && benchVisit(loop);
  const care = garden ? {clock:0,distance:null,stop:0,motion:0,waiting:false} : null;
  const returnPose=garden?{}:null;
  const actions = pet.kind==='cat' ? [['stretch',2.6],['groom',3.5],['look',1.7]]
    : [['sniff',2.6],['play',2.5],['nap',5.8],['look',1.6]];
  // Stable paw preference and tempo. Alternate the listening and shaking
  // finishes without changing the route or depending on the frame rate.
  const character=index>>1, paw=character%2 ? -1 : 1;
  const tempo=[1,.91,1.12,.96,1.06,.86][character%6];
  let sequence=character, looks=character;
  const ahead=new Vector3();
  const notice=petRecognition();

  // A pet runs a few extra steps along the existing walk. Only the leaf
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

  const initial = visit ? Math.max(0,visit.distance-(garden?.78:2.8))/length : (index*.095)%1;
  const point = walkPosition(loop, initial);
  let previous = 0, velocity = 0, travel = initial * length;
  let stopIn = 4 + index % 5, rest = 0, route = null, routeLength = 0;
  let readyAt = 0, destination, following = false;

  function along(path, distance, dt, halt) {
    const chase=update.leaf && update.leaf.elapsed>update.leaf.launch;
    const pace=chase?1.42:1+.37*(update.friend?.weight??0);
    const target = halt ? 0 : Math.min(speed*pace, Math.sqrt(2.2 * Math.max(0, distance)));
    velocity += Math.max(-dt * 1.8, Math.min(dt * 1.8, target - velocity));
    const walked = Math.min(distance, velocity * dt);
    return walked;
  }

  // If their schedules overlap, wait beside the cushion until she is ready.
  // The carer then leads by a few steps around the same public waterfront.
  let meetings=0,excursions=0,awayTime=0,trip,lapTime=0;
  function planWalk(dt,owner){
    if(care.away){
      awayTime+=dt;
      if(trip){
        trip.sample(awayTime,care.away);
        if(awayTime>=trip.duration){
          // Turn back to the window before resuming the campus route.
          care.away.angle=Math.PI*(1-MathUtils.smoothstep(awayTime-trip.duration,0,1.18));
          if(awayTime>=trip.duration+1.18){
            care.clock=afterTrip(excursions);
            care.away=null;
            trip=null;
          }
        }
      }else{
        sitOutside(awayTime,16,care.away);
        if(awayTime>=16)care.away=null;
      }
      return;
    }
    if(care.distance!==null){
      if(owner){
        // A newly assigned companion takes priority. Finish the carer's
        // walk independently without moving him across the map.
        care.motion=1;
        care.pat=null;
        care.stop=0;
        accompany(.92*dt);
      }
      return;
    }
    const atHome=update.activity?.name==='veranda' && !owner && !following;
    const window=carerWindow(care.clock,dt);
    if(window>=0){
      if(atHome && update.activity.elapsed<37){
        care.waiting=true;
        care.clock=23;
        care.visit=meetings++%3;
      }else if(window===1 || (window===2 && excursions%2===0)){
        care.independent=true;
        care.clock=23;
      }
    }
    if(care.waiting && atHome){
      if(update.activity.elapsed>=38.4)care.clock=Math.min(readyClock,care.clock+dt);
      return;
    }
    care.waiting=false;
    care.clock+=dt;
    if(care.independent && care.clock>=26){
      care.independent=false;
      care.clock=26;
      awayTime=0;
      // Alternate a quiet break, a local circuit and walks across bridges.
      // Visit each of the four neighbours once between solo bench breaks.
      const choice=excursions++%5;
      trip=choice===4?null:createCarerTrip(choice);
      care.away=trip?trip.sample(0):sitOutside(0,16,{});
    }
  }

  function onLap(a,dt,owner){
    const nap=care.visit===1;
    // When an adopter joins, shorten the quiet middle of the rest.
    // Never skip the takeoff, the landing or the walk back to the door.
    const end=lapDuration(nap);
    if(owner){
      care.waiting=false;
      if(lapTime>12.4&&lapTime<end-10.8)lapTime=end-10.8;
    }
    lapTime=Math.min(end,lapTime+dt);
    sampleLap(lapTime,nap,point,a,care.lap);
    point.add(visit.center);
    if(lapTime>=end){
      care.lap=null;
      delete a.lap;
      a.tuck=a.crouch=0;
      visit.sample(a,point);
    }
  }
  function accompany(walked){
    care.distance+=walked;
    if(care.distance>=parting){
      care.clock=soloClock+(care.distance-parting)/1.02;
      care.distance=null;
      care.stop=0;
    }
  }

  function update(seconds, owner, wait, result, sheltered=false, sun=null, still=false, passers=null, now) {
    update.remaining=Infinity;
    const dt = Math.max(0, Math.min(.08, seconds - previous));
    previous = seconds;
    if(owner || sheltered)update.leaf=null;
    // A brief trot uses the existing loop or the owner's approach. Never
    // draw a direct path across a building, bridge, or a resting place.
    const free=!sheltered && !still && !update.activity && !update.leaf;
    const locals=free && !garden && !following && !owner && passers?.length ? passers : null;
    if(locals)walkPosition(loop,((travel+1)%length)/length,ahead);
    update.friend=notice(seconds,point,ahead,locals,free && !wait ? owner : null);
    // A stationary first frame also gives the cat a place to rest.
    if(garden && still && !owner && !following && seconds===0 && !update.activity){
      travel=visit.distance;
      velocity=rest=0;
      update.activity={elapsed:18};
      visit.sample(update.activity,point);
    }
    if (!dt || (garden&&still)) return result.copy(point);
    if(care?.scenic){
      // Always disembark together, even if weather or a companion changes.
      if(care.scenic.sample(update.activity.elapsed+dt,point)){
        care.scenic=care.away=update.activity=null;
      }
      return result.copy(point);
    }
    if(care?.lap){
      onLap(update.activity,dt,owner);
      return result.copy(point);
    }
    if(care)planWalk(dt,owner);
    if(update.activity?.name==='veranda'){
      const a=update.activity;
      // The longer path down the garden uses the regular walking pace.
      let tick=dt;
      if(a.elapsed<3.42 || a.elapsed>41.23)tick*=.36;
      if(a.elapsed>=17 && a.elapsed<27){
        // Rest longer in wet weather, but always get back outside even
        // when the weather is pinned to rain for an entire session.
        if(owner)tick=Math.min(27-a.elapsed,dt*6);
        else if(sheltered)tick=dt*.25;
        else if(!sun)tick=dt*.5;
      }
      if(care.waiting && care.visit!==2 && a.elapsed<lapStart && a.elapsed+tick>=lapStart){
        care.clock=26;
        care.lap={};
        a.elapsed=lapStart;
        lapTime=0;
        visit.sample(a,point);
        onLap(a,0,owner);
        return result.copy(point);
      }
      a.elapsed=Math.min(a.duration,a.elapsed+tick);
      visit.sample(a,point);
      // Look through the water window only on visits where he is actually
      // coming up the path. Delay the first sip, never his refill or her exit.
      a.watch=0;
      if(a.elapsed>=3.36 && a.elapsed<5.11 && !owner && !care.away){
        const walker=carerWalk(seconds,false,returnPose,care);
        if(walker.motion>0 && Math.cos(walker.angle)>.95 && walker.z< -1.25 &&
           walker.z> -4.8 && Math.abs(walker.x-.70)<.04){
          const smooth=MathUtils.smoothstep;
          const watch=smooth(a.elapsed,3.36,3.99)*(1-smooth(a.elapsed,4.27,4.91));
          const bearing=Math.atan2(walker.x-(point.x-visit.center.x),walker.z-(point.z-visit.center.z));
          a.turn+=(bearing-a.turn-.35)*watch;
          a.watch=watch;
          a.drink*=smooth(a.elapsed,4.79,5.11);
        }
      }
      if(a.elapsed>=a.duration){
        update.activity=null;
        if(care.waiting){
          care.waiting=false;
          care.distance=care.motion=care.stop=0;
          // Only use a shared break in the daytime. Leave the campus clock
          // and their regular walking route paused at the garden gate.
          const hour=taipeiHour(now);
          if(care.visit===0 && !owner && !sheltered && sun?.y>.15 && hour>=6 && hour<18){
            const trip=care.scenic=createCatExcursion();
            care.away=trip.away;
            update.activity=trip.action;
            trip.sample(0,point);
          }
        }
      }
      return result.copy(point);
    }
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
    if(action && (owner || !action.tea && (action.release!=null || sheltered && !action.sheltered || action.bask && !sun))) {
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
        const nearby=from && from===to && localApproach(walkLoop(from),point,owner);
        const next = nearby || from && to && joinedFootRoute(from, point.clone(), to, owner);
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
        update.remaining=remaining/speed;
        walkPosition(route, Math.min(1, travel / routeLength), point);
      } else {
        if (!owner && following) {
          const home = !route?.returning && joinedFootRoute(districtAt(point), point.clone(), homeIsland, loop[0]);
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
      if(care?.distance!=null){
        const edge=update.activity.tea?1.75:.69;
        const t=update.activity.elapsed;
        care.stop=MathUtils.smoothstep(Math.min(rest,t),0,edge);
        if(care.pat){
          // Wait for the turn to finish. Both rigs sample one local clock,
          // so a missed frame cannot put the palm ahead of the cat's head.
          // One small step into the hand, then back to the same mark.
          // Keep her facing the carer on the retreat, not spinning around.
          const step=pettingStep(care.pat,t,rest);
          walkPosition(loop,((travel+step)%length)/length,point);
          if(rest<=0)care.pat=null;
        }
      }
      if (rest <= 0) {
        stopIn = 5 + (index * 3 + Math.floor(seconds)) % 5;
        update.activity=null;
      }
    } else if (length > 0) {
      const approach=visit && (garden||!sheltered) && travel<visit.distance ? visit.distance-travel : Infinity;
      const tea=care?.distance!=null && care.distance<teaStop ? teaStop-care.distance : Infinity;
      const available=Math.min(stopIn,approach,tea);
      const walked=along(loop,available,dt,false);
      update.remaining=(available-walked)/speed;
      if(care?.distance!=null){
        care.motion=Math.min(1,velocity/speed);
        accompany(walked);
      }
      stopIn -= walked;
      travel = (travel + walked) % length;
      walkPosition(loop, travel / length, point);
      if(tea-walked<1e-6){
        velocity=care.motion=0;
        care.distance=teaStop;
        rest=7.8;
        care.pat={offer:0,lift:0,touch:0,stroke:0};
        walkPosition(loop,((travel+.12)%length)/length,ahead);
        const turn=Math.atan2(ahead.x-point.x,ahead.z-point.z);
        update.activity={name:'look',elapsed:0,duration:rest,tea:true,pat:care.pat,paw,tempo,turn};
      }else if (approach-walked < .001) {
        velocity = 0;
        travel=visit.distance;
        stopIn=5;
        update.activity={name:garden?'veranda':'bench',elapsed:0,duration:visit.duration,paw,tempo};
        visit.sample(update.activity,point);
      } else if (stopIn < .012) {
        velocity = 0;
        const [name,duration]=actions[sequence++%actions.length];
        if(care)care.motion=0;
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
        if(!sheltered && (name==='play'||garden && name==='look'))update.leaf={elapsed:0,launch:rest,point:new Vector3()};
      }
    }
    gust(dt);
    return result.copy(point);
  }
  if(care)update.care=care;
  return update;
}
