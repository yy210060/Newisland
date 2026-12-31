import { residents } from './citizens.js';
import { residentPhase, residentSchedule } from './life-data.js';
import { residentDay } from './travel-schedule.js';

function mix(n){
  const x=Math.imul(n^(n>>>16),0x45d9f3b);
  const y=Math.imul(x^(x>>>16),0x45d9f3b);
  return (y^(y>>>16))>>>0;
}

const sites=['qixing','shamao','hehuan','tashan'];
const interests = {
  school:0, garden:0, market:0, 'village-hall':0, 'village-store':0,
  harbor:1, beach:1, park:1, court:2, lookout:2, 'village-garden':3,
  airport:3, wheel:3, fire:3, hospital:3
};

// The original neighbours and each pair in a red-tile home share a shuttle.
// For short sleepers, a scenic ride home replaces just that day's unbooked
// return leg. Nobody loses sleep, work or a purchase to a longer game day.
const parties=[];
for(let index=0;index<residents.length;index++){
  const host=residents[index];
  const regular=index===3?0:index===12?1:null;
  const friend=regular!==null || host.shop ? residents[index+1] : null;
  // Market riders may have a scooter to bring home, so they leave from home.
  const fromHome=!!friend || host.hobby==='market';
  const phase=fromHome?'sleep':'commute-home';
  const {phases,span}=residentSchedule(host);
  const offset=phases.find(p=>p[1]===phase)[0];
  parties.push({index,host,friend,regular,phase,offset,span,
    accessible:!!(host.usesWheelchair || friend?.usesWheelchair)});
  if(friend)index++;
}

function booking(p,state,other){
  const {index,host,friend,regular,phase}=p;
  if(state?.phase!==phase || (friend && (other?.phase!=='sleep'||other.startsAt>state.startsAt)))return;
  const start=state.startsAt;
  const day=Math.floor(start/residentDay);
  const hour=Math.floor(start/3600000+8)%24;
  if(hour<5||hour>=22)return;
  const familiar=regular!==null;
  const turn=day+(regular??index);
  // Never repeat on a three-day stride: that aliases the duck ferry.
  // Mix the starting order each round so the same neighbours do not
  // always claim the same platform first.
  const round=Math.floor(turn/4);
  const seed=mix(round*residents.length+index);
  const limited=!friend && index%3===2;
  if(familiar ? turn%2 : !limited && (turn%4 + (seed>>>29))%4>1)return;
  const available=(Math.min(state.endsAt,other?.endsAt??Infinity)-start)/1000;
  const length=familiar?56:phase==='sleep'?Math.min(82,available-3):available;
  if(length<56||available<(familiar?59:56)||length>130)return;
  // A rotating choice, weighted towards personal interests. Preserve morning
  // sunrise and evening tea for the original two parties.
  const visit=familiar?turn/2:Math.floor(turn/2);
  const favorite=interests[host.hobby]??index%4;
  const preference=(favorite+mix(day+index*499)%5)%4;
  const site=familiar && hour<8?'tashan':familiar && hour>=16?'qixing':
    hour>=19?(visit%2?'qixing':'shamao'):hour<7?'tashan':sites[preference];
  const variant=familiar?0:(Math.floor(visit/5)+index)%3;
  const priority=familiar?-1:mix(day*residents.length+index)/(limited?2:1);
  const board=familiar?5:phase==='sleep'?7:3;
  const home=familiar?5:8;
  return {...p,site,hour,priority,start,length,end:start+length*1000,variant,
    board,home,duration:length-home-board-30,otherStart:other?.startsAt};
}

// Compare reservations, not the order in which people happen to render.
// Reconstruct nearby departures on reload and across an eight-minute boundary.
// A blocked reservation stays blocked until it ends, even after the winner
// goes home. A tab opened midway through an outing sees the same travellers.
export function ridgeBookings(epoch,travelEpoch,at){
  const first=Math.floor(at/residentDay)*residentDay;
  const last=first+residentDay;
  const candidates=[];
  for(const p of parties){
    const {host,index,offset,span,friend}=p;
    const since=first-260000;
    // Use the ordinary cycle to find the anchor even during a ferry or flight.
    const initial=residentPhase(host,index,epoch,since);
    const phase=residentSchedule(host).phases.find(row=>row[1]===initial.phase);
    const base=initial.startsAt-phase[0];
    const anchor=base+offset;
    for(let start=anchor+Math.ceil((since-anchor)/span)*span;start<last+130000;start+=span){
      const state=residentPhase(host,index,epoch,start,travelEpoch);
      if(state.startsAt!==start)continue;
      const other=friend&&residentPhase(friend,index+1,epoch,start,travelEpoch);
      const trip=booking(p,state,other);
      if(trip)candidates.push(trip);
    }
  }
  return resolveBookings(candidates,first,last);
}

function resolveBookings(candidates,first=-Infinity,last=Infinity){
  return candidates.filter(b=>b.start<last && b.end>first && !candidates.some(a=>
    a!==b && a.site===b.site && a.start<b.end && b.start<a.end &&
    (a.priority<b.priority ||
     a.priority===b.priority && (a.start<b.start || a.start===b.start && a.index<b.index))));
}

export function ridgePlanner(){
  let block,anchor,travel,scheduled;
  return (epoch,travelEpoch,now)=>{
    const interval=Math.floor(now/residentDay);
    if(block!==interval || anchor!==epoch || travel!==travelEpoch){
      const previous=anchor===epoch && travel===travelEpoch ? scheduled : null;
      block=interval;anchor=epoch;travel=travelEpoch;
      scheduled=Number.isFinite(epoch)?ridgeBookings(epoch,travelEpoch,now):[];
      // Preserve the actual boarding choice through a rolling timetable
      // update, even when the weather has changed since take-off.
      if(previous)scheduled=scheduled.map(b=>previous.find(a=>a.host===b.host && a.start===b.start)??b);
    }
    return scheduled;
  };
}

// Also support isolated snapshots (without a clock), e.g. a pair in a room.
export function snapshotBookings(states){
  const result=[];
  for(const p of parties){
    const trip=booking(p,states.get(p.host.id),p.friend&&states.get(p.friend.id));
    if(trip)result.push(trip);
  }
  return resolveBookings(result);
}
