// B1 passengers use the railway clock, including while their stop is off
// screen. No resident record, trip preference or backend clock is changed.
import {MathUtils,Vector3} from 'three';
import {footPath,pathDistance} from './routes.js';
import {lap} from './rail-data.js';
import {passengers} from './passengers.js';
import {approaches,deckY,gates,stops} from './west-bay.js';
import {calls,westPeriod} from './west-bay-service.js';

const high=4.60;
export function westLiftY(seconds,lowY){
  const t=MathUtils.euclideanModulo(seconds,12);
  return MathUtils.lerp(lowY,high,MathUtils.smoothstep(t,3,6)-MathUtils.smoothstep(t,9,12));
}

const point=(x,z,y=deckY)=>new Vector3(x,y,z);
const [north,south,hospital,school,wheel]=approaches().map(a=>a.path);
const hallNorth=point(-57,25.5),hallSouth=point(-64,25.5);
const railPost=passengers.find(p=>p.station?.island==='children' && p.slot===0);
const eastDoor=point(-55.8,25.5);
const ring=['care-island:8','learning-island:13','learning-island:8','leisure-island:8'];
const paths=[hospital,south,school,wheel];
const accessible=(a,b)=>footPath(a,b,true,true).map(v=>v.clone().setY(deckY));
const northWalk=[...accessible(ring[0],'care-island:2'),north[0],hallNorth];
const southWalk=[...accessible(ring[2],ring[1]),south[0],hallSouth];
const towardsHall=[northWalk,[south[1],south[0],hallSouth],southWalk];
const eastbound=[gates[1],hallNorth,eastDoor];

// The two hospital travellers alternate between services. All approaches
// are timed from the same calls as the bus model and the departure sign.
const [hospitalCall,hub,campus,pier,returnCampus,returnHub]=calls;
export const westPassengers=[
  {from:0,to:1,depart:hospitalCall.leave-20,speed:.68,transfer:true,usesWheelchair:true},
  {from:0,to:1,depart:hospitalCall.leave-20+westPeriod,speed:.68,transfer:true},
  {from:1,to:3,depart:hub.arrive-16,speed:1.03},
  {from:2,to:3,depart:campus.arrive-19,speed:1.09,alightDelay:1.65},
  {from:3,to:2,depart:pier.leave-12,speed:1.02},
  {from:2,to:0,depart:returnCampus.arrive-14,speed:.68,alightDelay:2.0},
  {from:1,to:0,depart:returnHub.arrive-23,speed:.78},
  {from:0,to:1,depart:hospitalCall.leave+64,speed:1.08}
];

const reverse=path=>path.slice().reverse();
const threshold=i=>point(stops[i].x+(i===1?0:.72),stops[i].z+(i===1?.72:0));
const waiting=i=>i===1?point(-61.46,26.61):point(stops[i].x+2.65,stops[i].z+1.40);

// Follow the gap between both wings of each shelter. The accessible bay
// is in the positive Z wing; the opposite wing contains bench seats.
function access(i){
  if(i===1)return [south[1],south[0],hallSouth,gates[1]];
  const {x,z}=stops[i];
  return [paths[i][2],paths[i][1],point(x+2.65,z),gates[i]];
}

function walkOnly({from,to,transfer}){
  if(transfer)return [...northWalk,eastDoor];
  const current=accessible(ring[from],ring[to]);
  if(from===3 || to===3)return current;
  const through=[...towardsHall[from],...reverse(towardsHall[to])];
  return pathDistance(through)<pathDistance(current)?through:current;
}

function schedule(start,speed){
  const steps=[];
  let time=start;
  function add(type,a,b,until,extra){
    if(until>time)steps.push({type,a,b,start:time,end:until,...extra});
    time=until;
  }
  function walk(path,type='walk',extra){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      add(type,a,b,time+a.distanceTo(b)/speed,extra);
    }
  }
  return {steps,add,walk,speed,get time(){return time;}};
}

function busRoute(person,start){
  const {from,to,speed}=person;
  const trip=schedule(start,speed);
  const lead=access(from),wait=waiting(from),door=threshold(from);
  const inside=from===1;
  trip.walk(lead.slice(0,-1));
  const split=lead.at(-2);
  // Leave the central aisle open beside the passengers getting off.
  const toWait=inside?[split,point(-63.2,26.61),wait]:[split,wait];
  trip.walk(toWait,'shelter');
  const toDoor=inside?[wait,gates[from],door]:[wait,split,gates[from],door];
  const boardTime=pathDistance(toDoor)/speed;
  const out=calls.find(c=>c.stop===from && Math.sign(c.next-from)===Math.sign(to-from));
  const back=calls.find(c=>c.stop===to && c.arrive>out.leave)??calls[0];
  const base=westPeriod*Math.ceil((trip.time+boardTime+1-out.leave)/westPeriod);
  const board=base+out.leave-1-boardTime;
  const alight=base+back.arrive+(back.arrive<out.leave?westPeriod:0)+1+(person.alightDelay??0);
  if(board<base+out.arrive+.8)return null;
  // A resident boarding this same service can take the commuter’s place.
  trip.busDeparture=base+out.leave;
  trip.add('wait',wait,wait,board,{face:door,stop:from});
  trip.walk(toDoor,'board',{stop:from});
  const exit=threshold(to);
  trip.add('ride',door,exit,alight,{from,to});
  trip.walk([exit,gates[to]],'alight',{stop:to});
  trip.walk(person.transfer?eastbound:reverse(access(to)));
  return trip;
}

// Reach the call point first. Boarding starts 1.25s into a stationary
// window, with the full 1.25s needed to clear the landing before travel.
function lift(trip,low,up,approach,center,exit){
  const offset=up?0:6;
  const base=Math.ceil((trip.time-offset-1.25)/12)*12+offset;
  trip.add('lift-wait',approach,approach,base+1.25,{face:center});
  trip.add('lift-enter',approach,center,base+2.5);
  const other=center.clone().setY(up?high:low);
  trip.add('lift',center,other,base+6.15,{low,face:exit});
  trip.add('lift-exit',other,exit,base+7.35);
}

function transfer(trip){
  const {landing,wait,line,threshold,station}=railPost;
  const low=landing.y;
  const west=point(-55.8,29.5),east=point(-43.8,32,high);
  const first=point(-55.8,28.42),corner=point(-53,32,high);
  const top=west.clone().setY(high),ramp=top.clone().lerp(corner,1.08/top.distanceTo(corner));
  const before=point(-44.88,32,high),after=point(-43.8,33.08,low);
  trip.walk([eastDoor,first],'concourse');
  lift(trip,deckY,true,first,west,ramp);
  trip.walk([ramp,corner,before],'crossing');
  lift(trip,low,false,before,east,after);
  // The island ramp crosses the bend before it reaches the platform.
  // Yield on the straight, clear of both the bend and the lift exit.
  // Match the height where the feeder meets the sloping station walk.
  const axis=railPost.origin.clone().sub(landing);
  const bend=landing.clone().addScaledVector(axis,(-43.8-landing.x)/axis.x);
  const seam=bend.clone();
  seam.z-=.4*Math.hypot(1,axis.z/axis.x);
  const refuge=point(-43.8,33.6,MathUtils.lerp(low,seam.y,(33.6-32.82)/(seam.z-32.82)));
  trip.walk([after,refuge],'platform');
  const reach=trip.time+(refuge.distanceTo(seam)+seam.distanceTo(bend)+bend.distanceTo(landing))/trip.speed;
  const nearest=station.arrival+Math.round((reach-station.arrival)/lap)*lap;
  const gap=reach-nearest;
  const clear=gap>=-8.7 && gap< -2.5 ? -2.5 : gap>=-1.8 && gap<2.2 ? 2.2 : gap;
  if(clear>gap)trip.add('yield',refuge,refuge,trip.time+clear-gap,{face:bend});
  trip.walk([refuge,seam,bend,landing,wait],'platform');
  // Take over slot zero instead of adding a third body at the rail door.
  const arrival=station.arrival+Math.ceil((trip.time-station.arrival-.42)/lap)*lap;
  trip.add('rail-wait',wait,wait,arrival+.42,{face:line});
  trip.add('rail-board',wait,line,arrival+1.25);
  trip.add('rail-board',line,threshold,arrival+1.66);
  trip.railArrival=arrival;
}

// Compare the full door-to-door alternatives, not just time in motion.
// The east lift is common to both routes to the railway.
export function westItinerary(person,start=person.depart){
  const walk=schedule(start,person.speed);
  walk.walk(walkOnly(person));
  const bus=busRoute(person,start);
  const trip=bus && bus.time<walk.time?bus:walk;
  const walkingArrival=walk.time,busArrival=bus?.time;
  if(person.transfer)transfer(trip);
  return {steps:trip.steps,walkingArrival,busArrival,busDeparture:trip.busDeparture,
    railArrival:trip.railArrival,start,end:trip.time};
}

// Cache per traveller, not per frame. A seek or a camera change can sample
// the exact same plan even during a lift ride or across the midnight wrap.
export function westPassengerSchedule(){
  const plans=[];
  function update(seconds){
    for(const [i,person] of westPassengers.entries()){
      const period=person.transfer?2*westPeriod:westPeriod;
      const start=person.depart+Math.floor((seconds-person.depart)/period)*period;
      if(plans[i]?.start!==start)plans[i]=westItinerary(person,start);
    }
  }
  function replaces(post,time){
    return post===railPost && plans.some(({railArrival})=>time>=railArrival-30 && time<railArrival+2);
  }
  return {update,replaces,plans};
}

// Hide a rider inside a vehicle; the next visible point is at the open
// door at the destination, not the origin or an interpolated sea position.
export function westPassengerPosition(plan,time,result){
  if(time<plan.start || time>=plan.end)return;
  const part=plan.steps.find(step=>time<step.end);
  if(!part || part.type==='ride')return;
  if(part.type==='lift')result.copy(part.a).setY(westLiftY(time,part.low));
  else result.lerpVectors(part.a,part.b,(time-part.start)/(part.end-part.start));
  return part;
}

export function outsideBay(part,p){
  if(part.type!=='walk')return false;
  // Fold umbrellas before entering the cantilevered stops or the main hall.
  if(p.z>=19.5 && p.z<=31 && p.x>=-71 && p.x<=-54.5)return false;
  return !stops.some(({x,z,island})=>island && Math.abs(p.z-z)<2.5 && p.x<x+4.45 && p.x>x);
}
