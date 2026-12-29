import {dwell, lap, stations} from './rail-data.js';
import {calls, westNames, westPeriod} from './west-bay-service.js';

// Use the same absolute seconds as transit.update's railSeconds. The display
// doors (platformStatus) and B1 sliding doors (westPosition) take .30 / .80
// seconds to open. A late visitor cannot board through a closing door.
const train = stations.map((s,stop)=>({
  stop, next:(stop+1)%stations.length, terminal:null, start:s.arrival,
  leave:s.arrival+dwell, end:s.arrival+dwell+s.travel
}));
const bus = calls.map((c,i)=>({
  stop:c.stop, next:c.next, terminal:c.next>c.stop ? westNames.length-1 : 0,
  start:c.arrive, leave:c.leave, end:calls[i+1]?.arrive ?? calls[0].arrive+westPeriod
}));

// Select one physical run. At a shared B1 stop, the optional terminal
// specifies the direction. Leaving it unset chooses the first open door.
export function planRide(stop, seconds, terminal=null) {
  if (!stop || !Number.isFinite(seconds)) return null;
  const {kind,index}=stop;
  if (kind!=='train' && kind!=='bus') return null;
  const period=kind==='train' ? lap : westPeriod;
  const opening=kind==='train' ? .30 : .80;
  let ride=null;
  for (const call of kind==='train' ? train : bus) {
    if (call.stop!==index || (terminal!=null && call.terminal!==terminal)) continue;
    let cycle=Math.floor((seconds-call.start)/period)*period;
    if (seconds>cycle+call.leave-opening) cycle+=period;
    const board=cycle+call.start+opening;
    if (!ride || board<ride.board) {
      ride={kind,from:index,to:call.next,terminal:call.terminal,
        board,depart:cycle+call.leave,arrive:cycle+call.end+opening};
    }
  }
  return rideState(ride,seconds);
}

// The caller owns this leg and can cancel it by discarding it. No timer,
// vehicle, resident itinerary or saved state is mutated. A skipped frame
// can cross several boundaries, but the visitor only ever travels one stop.
export function rideState(ride, seconds, instant=false) {
  if (!ride || ride.phase==='arrived' || !Number.isFinite(seconds)) return ride??null;
  if (instant || seconds>=ride.arrive) return {...ride,phase:'arrived',remaining:0,seconds};
  if (seconds<ride.seconds && seconds<ride.board) {
    // The live epoch can replace a local clock after the initial request.
    // Rejoin that service at the same stop and in the same direction.
    return planRide({kind:ride.kind,index:ride.from},seconds,ride.terminal);
  }
  const phase=seconds<ride.board ? 'waiting' : seconds<ride.depart ? 'boarding' : 'riding';
  const end=phase==='waiting' ? ride.board : phase==='boarding' ? ride.depart : ride.arrive;
  return {...ride,phase,remaining:Math.ceil(end-seconds),seconds};
}

// Continue in the original direction, turning round at the B1 termini.
// If the vehicle has left, offer the next matching service at this stop.
export function continueRide(ride,seconds) {
  if (!ride) return null;
  const direction=ride.to===ride.terminal ? null : ride.terminal;
  return planRide({kind:ride.kind,index:ride.to},seconds,direction);
}

// The busiest journey is eight train legs. Lay them out once against their
// own arrival times, so skipping a frame never books a different vehicle.
export function journey(startStop,destinationIndex,seconds) {
  const first=planRide(startStop,seconds);
  if (!first) return null;
  const {from,kind}=first;
  let destination=destinationIndex??first.to;
  const count=kind==='bus' ? westNames.length : stations.length;
  if (!Number.isInteger(destination) || destination<0 || destination>=count || destination===from) return null;
  const terminal=kind==='bus' ? (destination>from ? count-1 : 0) : null;
  function timetable(at) {
    const legs=[planRide({kind,index:from},at,terminal)];
    while (legs.at(-1).to!==destination) {
      const leg=legs.at(-1);
      legs.push(continueRide(leg,leg.arrive));
    }
    return legs;
  }
  let scheduledAt=seconds, previous=seconds, personal=null;
  let legs=timetable(seconds), state={...legs[0],destination};

  // Ringing the bell changes only this visitor's destination. Truncate
  // the itinerary now so a skipped frame or "go straight there" still
  // uses that same stop, even if several other calls have passed.
  let requested=false,exitTime=0;
  function requestStop(){
    if(requested||state.phase==='waiting'||state.phase==='arrived')return false;
    requested=true;
    destination=state.to;
    legs.length=legs.findIndex(leg=>leg.to===destination)+1;
    state={...state,destination};
    return true;
  }
  function step(now,instant=false) {
    if (!Number.isFinite(now)) return state;
    const dt=Math.max(0,now-previous);
    if(state.phase==='arrived'){
      exitTime+=dt;
      previous=now;
      return state;
    }
    // A clock correction while seated must never put the rider back
    // on the platform or move a stop request to a different call.
    if(personal===null && now<previous && state.phase!=='waiting')personal=state.seconds;
    if (personal!==null) {
      // A private express ride advances only by forward clock deltas.
      // Rebase a backwards correction without replaying crossed stops.
      const end=legs.at(-1).arrive;
      exitTime=Math.max(0,personal+dt-end);
      personal=instant ? end : Math.min(end,personal+dt);
    } else if (now<scheduledAt) {
      scheduledAt=now;
      legs=timetable(now);
    }
    previous=now;
    const at=personal??now;
    const leg=(!instant && legs.find(item=>item.arrive>at)) || legs.at(-1);
    state={...rideState(leg,at,instant),destination};
    if(personal===null)exitTime=Math.max(0,at-leg.arrive);
    return state;
  }

  function skipWait(now) {
    if (state.phase!=='waiting' || !Number.isFinite(now) || step(now).phase!=='waiting') return state;
    personal=Math.max(state.board,state.depart-1.5);
    return step(now);
  }

  return {step,skipWait,requestStop,get requested(){return requested;},
    get state(){return state;},get expressSeconds(){return personal;},
    get exitTime(){return exitTime;}};
}
