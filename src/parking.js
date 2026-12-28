import { residents } from './citizens.js';
import { eligible, currentMotor, motorcycle } from './garage.js';
import { residentPhase, residentSchedule } from './life-data.js';
import { commuterBike } from './trips.js';
import { ridePlan } from './bridge-rides.js';
import { parkingBay } from './scooter-bridge.js';
import { makeMotorcycle } from './motorcycle.js';
import { readLocal, storeLocal } from './ui.js';

const slots=new Map(residents.filter(eligible).map((p,i)=>[p.id,i]));

// A round trip is anchored to the resident's work departure. A life refresh
// during a shift can reconstruct the parked vehicle without replaying frames.
export function createParking(group,signals) {
  const records=new Map();
  function visit(person,state,epoch,travelEpoch,wet,lightRain=false) {
    const slot=slots.get(person.id);
    if(slot===undefined || !state)return;
    const garage=state.garage;
    const stamp=garage?.changedAt??0;
    const last=records.get(person.id);
    if(last && last.start===state.startsAt && last.stamp===stamp && last.name===state.phase)return last;
    const {phases}=residentSchedule(person);
    const phase=phases.findIndex(p=>p[1]===state.phase);
    const back=person.hobby==='market'?7:5;
    const day=state.startsAt-(phases[phase]?.[0]??0);
    const departure=day+phases[1][0];
    const previous=garage?.changes?.find(c=>c.at>departure);
    // A receipt grants ownership only. Both null and legacy 'shared' mean
    // the resident's default, including when a mid-trip change is replayed.
    const selected = previous ? motorcycle(previous.previous) : currentMotor(garage);
    let item = selected ?? commuterBike(person, false);
    let rainRide=false,away=false,ride=false,continuation=null;
    const outing=phase===6 && back===5;
    if(item && phase>=1 && (phase<=back || outing)){
      const key='newisland-commute-'+person.id;
      const cache=last?.departure===departure?last:readLocal(key);
      const rain=cache?.departure===departure?cache.rain:wet;
      // Decide once for the round trip. A downpour or insufficient time
      // means leaving the motorcycle at home, never speeding up in rain.
      const duration=i=>((phases[i+1]?.[0]??residentSchedule(person).span)-phases[i][0])/1000;
      const allow=cache?.departure===departure?cache.lightRain:lightRain;
      rainRide=Boolean(rain && allow &&
        ridePlan(person.home,person.job.at,duration(1)-7,slot,false,true) &&
        ridePlan(back===5?'tower':person.hobby,back===5?person.hobby:person.home,
          duration(back)-(back===5?0:7),slot,back===5,true));
      if(cache?.departure!==departure)storeLocal(key,{departure,rain,lightRain});
      const ordinary=t=>residentPhase(person,residents.indexOf(person),epoch,t,travelEpoch).phase;
      const available=(!rain || rainRide) && (!Number.isFinite(travelEpoch) ||
        (ordinary(departure)==='commute-work' && ordinary(day+phases[5][0])==='commute-hobby' &&
         ordinary(day+phases[back][0])===phases[back][1]));
      away=available && phase>1 && phase<=back;
      ride=available && (phase===1 || phase===back);
      // A long walk after parking can extend into the leisure interval.
      // Derive its position from the same timestamps after a page reload.
      if(available && outing){
        const start=day+phases[5][0];
        const seconds=(state.startsAt-start)/1000;
        const plan=ridePlan('tower',person.hobby,seconds,slot,true,rainRide);
        if(plan && plan.seconds>seconds){
          const startsAt=start+plan.seconds*1000;
          continuation={start,plan,activity:{...state,startsAt}};
        }
      }
      wet=rain;
    }
    if(!ride && !away)item=currentMotor(garage);
    let bike=last?.bike;
    if(bike && bike.userData.product!==item?.id) {
      group.remove(bike);
      bike.children.forEach(m=>m.geometry.dispose());
      bike=null;
    }
    if(item && !bike){
      bike=makeMotorcycle(item.id,item.color,undefined,true,false,slot%2===1);
      bike.userData={parkedFor:person.id,product:item.id,slot};
      bike.scale.setScalar(.71);
      group.add(bike);
    }
    const record={start:state.startsAt,name:state.phase,stamp,bike,away,slot,departure:phase>0?departure:null,
      rain:wet,rainRide,item:ride?item:null,transfer:phase===5,continuation};
    records.set(person.id,record);
    return record;
  }
  function position(record,moving,arrived) {
    if(!record)return;
    const {bike,slot,away}=record;
    const home=arrived?away:!away;
    signals?.park(slot, bike && !moving ? home : null);
    if(!bike)return;
    bike.visible=!moving;
    if(moving || bike.userData.home===home)return;
    const {point,heading}=parkingBay(home,slot);
    bike.userData.home=home;
    bike.position.copy(point);
    bike.rotation.y=heading;
  }
  function location(id) {
    const record=records.get(id);
    if(!record?.bike)return null;
    const {bike,slot}=record;
    if(!bike.visible)return '潮弧大橋行駛中';
    return (bike.userData.home?'住宅島':'商業島')+' · '+String(slot+1).padStart(2,'0')+' 號車位';
  }
  return {visit,position,location};
}
