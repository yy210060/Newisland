// B1 passengers use the railway clock, including while their stop is off
// screen. No resident record, trip preference or backend clock is changed.
import {MathUtils,Vector3} from 'three';
import {footPath,pathDistance} from './routes.js';
import {lap} from './rail-data.js';
import {stationFeeder} from './rail-geometry.js';
import {passengers} from './passengers.js';
import {approaches,deckY,gates,stops,hallPoint,bayBounds} from './west-bay.js';
import {calls,westPeriod,westBand} from './west-bay-service.js';

const high=4.60;
export function westLiftY(seconds,lowY){
  const t=MathUtils.euclideanModulo(seconds,12);
  return MathUtils.lerp(lowY,high,MathUtils.smoothstep(t,3,6)-MathUtils.smoothstep(t,9,12));
}

const point=(x,z,y=deckY)=>new Vector3(x,y,z);
const [north,south,hospital,school,wheel]=approaches().map(a=>a.path);
const hallNorth=hallPoint(-57,25.5),hallSouth=hallPoint(-64,25.5);
const railPost=passengers.find(p=>p.station?.island==='children' && p.slot===0);
const eastDoor=hallPoint(-55.8,25.5);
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
  {from:3,to:2,depart:pier.leave-20,speed:1.02},
  {from:2,to:0,depart:returnCampus.arrive-14,speed:.68,alightDelay:2.0},
  {from:1,to:0,depart:returnHub.arrive-23,speed:.78},
  {from:0,to:1,depart:hospitalCall.leave+64,speed:1.08}
];

const reverse=path=>path.slice().reverse();
// Hide passengers as their feet cross the sill, not out on the bridge plate.
const threshold=i=>point(stops[i].x+(i===1?0:.60),stops[i].z+(i===1?.60:0));
const waiting=i=>i===1?hallPoint(-61.46,26.61):point(stops[i].x+2.65,stops[i].z+1.40);

// Follow the gap between both wings of each shelter. The accessible bay
// is in the positive Z wing; the opposite wing contains bench seats.
function access(i,lane=0){
  if(i===1)return [south[1],south[0],hallSouth,gates[1]];
  const {x,z}=stops[i];
  if(lane){
    // A resident may catch up to an earlier arrival. Use both sides of
    // the 1.62-wide waterfront ramp and merge only at its far end.
    const edge=paths[i][1].clone();
    edge.z+=lane;
    return [paths[i][2],point(paths[i][2].x-1,z+lane),edge,point(x+2.65,z+lane),gates[i]];
  }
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
  function walk(path,type='walk',extra,deadline){
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      // Pin the last step to the published gate time. Summing fractional
      // steps can otherwise expose the passenger on the departure frame.
      const end=deadline!=null && i===path.length-1 ? deadline : time+a.distanceTo(b)/speed;
      add(type,a,b,end,extra);
    }
  }
  return {steps,add,walk,speed,get time(){return time;}};
}

function busRoute(person,start){
  const {from,to,speed}=person;
  const trip=schedule(start,speed);
  const lead=access(from,from===3 || (from===2 && person.overtake) ? .37 : 0),wait=waiting(from),door=threshold(from);
  const inside=from===1;
  trip.walk(lead.slice(0,-1));
  const split=lead.at(-2);
  // Leave the central aisle open beside the passengers getting off.
  const toWait=inside?[split,hallPoint(-63.2,26.61),wait]:[split,wait];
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
  trip.walk(toDoor,'board',{stop:from},trip.busDeparture-1);
  const exit=threshold(to);
  trip.add('ride',door,exit,alight,{from,to});
  trip.walk([exit,gates[to]],'alight',{stop:to});
  const lane=to===3 ? (person.overtake ? .37 : -.37) : 0;
  trip.walk(person.transfer?eastbound:reverse(access(to,lane)));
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
  const west=hallPoint(-55.8,29.5),east=point(landing.x+2.1,west.z+2.5,high);
  const first=hallPoint(-55.8,28.42),corner=hallPoint(-53,32,high);
  const top=west.clone().setY(high),ramp=top.clone().lerp(corner,1.08/top.distanceTo(corner));
  const before=point(east.x-1.08,east.z,high),after=point(east.x,east.z+1.08,low);
  trip.walk([eastDoor,first],'concourse');
  lift(trip,deckY,true,first,west,ramp);
  trip.walk([ramp,corner,before],'crossing');
  lift(trip,low,false,before,east,after);
  // The island ramp crosses the bend before it reaches the platform.
  // Yield on the straight, clear of both the bend and the lift exit.
  // Match the height where the feeder meets the sloping station walk.
  const axis=railPost.origin.clone().sub(landing);
  const bend=landing.clone().addScaledVector(axis,(east.x-landing.x)/axis.x);
  const seam=stationFeeder(railPost.origin,landing);
  const refuge=point(east.x,east.z+1.6,MathUtils.lerp(low,seam.y,.78/(seam.z-east.z-.82)));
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

// Keep two spare rigs for both directions. The service band is sampled
// once at the scheduled departure, so a clock boundary cannot drop a
// passenger halfway through boarding or while walking away from the bus.
export const extraWestRiders=2;
function queuePlan(person,start,delay,slot){
  const {speed,to}=person;
  const trip=schedule(start+slot*2.55,speed);
  const spots=[waiting(1),hallPoint(-62.46,26.61),hallPoint(-63.46,26.61)];
  const door=threshold(1),exit=threshold(to===3?2:0);
  const call=to===3?hub:returnHub;
  const base=start-person.depart;
  const target=to===3?campus.arrive:hospitalCall.arrive+westPeriod;
  const stop=to===3?2:0;
  const turn=hallPoint(-64.47,26.61);
  trip.walk([south[1],south[0],turn]);
  trip.walk([turn,hallPoint(-63.46,26.61),...spots.slice(slot,2).reverse()],'shelter');
  const toDoor=[...spots.slice(0,slot+1).reverse(),gates[1],door];
  const busDeparture=base+call.leave,entered=busDeparture-1-delay;
  trip.add('wait',spots[slot],spots[slot],entered-pathDistance(toDoor)/speed,{stop:1,face:door});
  trip.walk(toDoor,'board',{stop:1},entered);
  trip.add('ride',door,exit,base+target+(to===3?1+(slot-1)*1.45:slot===1?2:4.3),{from:1,to:stop});
  const walkOut=stop===0&&slot===2?schedule(trip.time,.68):trip;
  walkOut.walk([exit,gates[stop]],'alight',{stop});
  walkOut.walk(reverse(access(stop,stop===2?-.37:0)));
  if(walkOut!==trip)trip.steps.push(...walkOut.steps);
  return {start:start+slot*2.55,end:walkOut.time,busDeparture,entered,steps:trip.steps};
}

// Cache per traveller, not per frame. A seek or a camera change can sample
// the exact same plan even during a lift ride or across the midnight wrap.
export function westPassengerSchedule(){
  const plans=[];
  let lastEpoch,activeQueue;
  function update(seconds,epoch){
    for(const [i,person] of westPassengers.entries()){
      const period=person.transfer?2*westPeriod:westPeriod;
      const start=person.depart+Math.floor((seconds-person.depart)/period)*period;
      if(plans[i]?.start===start && lastEpoch===epoch)continue;
      const plan=plans[i]=westItinerary(person,start);
      if(person.from!==1 || !Number.isFinite(epoch))continue;
      const band=westBand(epoch+plan.busDeparture*1000);
      const count=band==='night'?0:band==='day'?1:extraWestRiders;
      // Move the lead passenger up instead of squeezing followers into
      // the closing door. Keep the original route and alighting time.
      const delay=count*1.75;
      if(count){
        const ride=plan.steps.find(s=>s.type==='ride');
        if(!ride)continue;
        for(const step of plan.steps){
          if(step.type==='wait'||step.type==='board')step.end-=delay;
          if(step.type==='board'||step.type==='ride')step.start-=delay;
        }
        plan.entered=ride.start;
      }
      plan.followers=Array.from({length:count},(_,index)=>queuePlan(person,start,(count-1-index)*1.75,index+1));
    }
    lastEpoch=epoch;
    // The two runs use disjoint windows. Reuse the same two visual slots.
    const active=plans.find(p=>p.followers?.length && seconds>=p.start && seconds<p.followers.at(-1).end);
    if(active===activeQueue)return;
    activeQueue=active;
    plans.length=westPassengers.length;
    if(active)plans.push(...active.followers);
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
  if(p.z>=bayBounds.north && p.z<=bayBounds.south && p.x>=bayBounds.west && p.x<=bayBounds.east)return false;
  return !stops.some(({x,z,island})=>island && Math.abs(p.z-z)<2.5 && p.x<x+4.45 && p.x>x);
}
