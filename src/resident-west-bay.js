import {westPosition} from "./west-bay-position.js";
import {roadY} from "./west-bay.js";
// Optional scenic trip on the way home. Work, checkout, booked excursions
// and server events keep their original timetable. Rebuild from any of
// the three adjacent snapshots when reopening the site mid-trip.
import {originalResidents} from './citizens.js';
import {residentPhase} from './life-data.js';
import {footPath,pathDistance,walkPosition,residencePosition} from './routes.js';
import {bikeTopSpeed} from './commute.js';
import {eligible} from "./garage.js";
import {english} from './language.js';
import {westPassengers,westItinerary,westPassengerPosition,outsideBay} from './west-bay-passengers.js';

const starts=new Map([['school',2],['court',2],['garden',3],['lookout',3]]);
const ring=stop=>stop===2?'learning-island:8':'leisure-island:8';
const residents=originalResidents.filter(p=>starts.has(p.hobby));
const caption=(zh,en)=>english?en:zh;
const status={
  walk:{label:caption('步行前往 B1 站牌','Walking to the B1 stop')},
  wait:{label:caption('在候車亭等候 B1','Waiting for B1 at the shelter')},
  board:{label:caption('正在登上 B1','Boarding B1')},
  south:{label:caption('搭乘 B1 前往海風摩天輪','On B1 to Sea Breeze Ferris Wheel')},
  north:{label:caption('搭乘 B1 前往共學學校','On B1 to Community School')},
  home:{label:caption('下車後步行返家','Walking home from the B1 stop')}
};

export function westHomeTrip(p,snapshot,epoch,travelEpoch) {
  const from=starts.get(p.hobby);
  if(!from || !Number.isFinite(epoch) || !snapshot ||
    !['hobby','commute-home','sleep'].includes(snapshot.phase))return;
  const index=originalResidents.indexOf(p);
  if(index<0)return;
  const phase=at=>residentPhase(p,index,epoch,at,travelEpoch);
  const home=snapshot.phase==='hobby'?phase(snapshot.endsAt):
    snapshot.phase==='sleep'?phase(snapshot.startsAt-1):snapshot;
  if(home.phase!=='commute-home'||home.from!==p.hobby||home.destination!==p.home)return;
  const leisure=phase(home.startsAt-1), rest=phase(home.endsAt);
  if(leisure.phase!=='hobby'||rest.phase!=='sleep'||leisure.endsAt-leisure.startsAt<38000)return;
  // Do not take a neighbour's shared supper slot, even if the weather
  // changes or the resident is viewed again after their return.
  if(p.room===4){
    const friend=originalResidents[index+1];
    const visit=residentPhase(friend,index+1,epoch,rest.startsAt,travelEpoch);
    if(visit.phase==='sleep'&&visit.startsAt<rest.startsAt&&
      Math.min(rest.endsAt,visit.endsAt)-rest.startsAt>=39000)return;
  }
  const to=from===2?3:2;
  const feeder=footPath(p.hobby,ring(from),true,p.usesWheelchair);
  const exit=footPath(ring(to),p.home,true,p.usesWheelchair);
  if(!feeder.length||!exit.length)return;
  const seconds=ms=>(ms-epoch)/1000;
  // Keep a full activity after the transfer from the parking area.
  // Residents without a scooter have no parking connection to make.
  const visitMs=eligible(p)?31000:10000;
  const start=seconds(leisure.startsAt+visitMs);
  const actor=westPassengers.find(a=>a.from===from&&a.to===to);
  const route=westItinerary({...actor,speed:2.2,overtake:true},start+pathDistance(feeder)/bikeTopSpeed);
  if(!Number.isFinite(route.busDeparture))return;
  const door=route.end+pathDistance(exit)/bikeTopSpeed;
  const end=Math.ceil(door*1000)+epoch+7000;
  if(end>rest.endsAt-18000 || end<home.endsAt)return;
  return {feeder,exit,start,door,route,
    leisure:{...leisure,endsAt:leisure.startsAt+visitMs},
    home:{...home,startsAt:leisure.startsAt+visitMs,endsAt:end},
    rest:{...rest,startsAt:end}};
}

export function westHomePosition(plan,time,bus,out) {
  const {route,feeder,start,home,door,exit}=plan;
  if(time<route.start){
    walkPosition(feeder,(time-start)/(route.start-start),out);
    return status.walk;
  }
  if(time>=route.end){
    if(time>=door)residencePosition(home,(time-door)/7,out);
    else walkPosition(exit,(time-route.end)/(door-route.end),out);
    return status.home;
  }
  const step=westPassengerPosition(route,time,out);
  if(!step){
    if(bus)out.copy(bus);
    else { const {x,z}=westPosition(time); out.set(x,roadY,z); }
    out.y+=.3;
    return stepOnboard(plan);
  }
  return status[step.type]??(step.type==='shelter'?status.wait:status.home);
}
function stepOnboard(plan){return starts.get(plan.home.from)===2?status.south:status.north;}

export function residentBus() {
  const cache=new Map(), journeys=new Map(), departures=new Set();
  function update(states,epoch,travelEpoch,now) {
    departures.clear();
    journeys.clear();
    for(const p of residents){
      const state=states.get(p.id);
      if(!state)continue;
      let record=cache.get(p.id);
      if(record?.source!==state||record.epoch!==epoch||record.travelEpoch!==travelEpoch){
        record={source:state,epoch,travelEpoch,plan:westHomeTrip(p,state,epoch,travelEpoch)};
        cache.set(p.id,record);
      }
      const plan=record.plan;
      if(!plan || now<plan.leisure.startsAt || now>=plan.rest.endsAt)continue;
      const key=plan.route.busDeparture;
      if(departures.has(key))continue;
      departures.add(key);
      plan.state=now<plan.home.startsAt?plan.leisure:now<plan.rest.startsAt?plan.home:plan.rest;
      plan.status=null;
      journeys.set(p.id,plan);
    }
  }
  function position(plan,time,bus,out) {
    plan.status=westHomePosition(plan,time,bus,out);
    plan.sheltered=!outsideBay({type:'walk'},out);
    return plan.status===status.south||plan.status===status.north;
  }
  return {departures,journeys,update,position};
}
