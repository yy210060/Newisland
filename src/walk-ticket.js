import {westNames} from './west-bay-service.js';
import {english,t} from './language.js';
import {journey,planRide} from './walk-ride.js';
import {walkCabin,seatKeys,exitDuration} from './walk-cabin.js';
import {walkStop,walkStops,nearbyStop,stopLanding} from './walk-stops.js';

export function boardingHint(origin,destination,seconds,english,instant){
  if(instant)return english?'Direct ride':'直接抵達';
  const terminal=origin.kind==='bus'?(origin.index<destination?westNames.length-1:0):null;
  const at=planRide(origin,seconds,terminal);
  if(!at)return '';
  if(at.phase==='boarding')return english?'Board now':'可上車';
  return english?'Board in '+at.remaining+' s':at.remaining+' 秒後上車';
}

export function stopId(stop){
  return stop.kind==='bus'?'b1-'+stop.index:'station-'+stop.area;
}

// Keep timetable time separate from animation frames and from real resident
// journeys. Only the visitor's camera can opt into skipping a platform wait.
export function walkTicket({get,on,walker,scene,ground,focus,embark,land}){
  const card=get('ticket'),to=get('destination'),leg=get('leg'),action=get('board');
  const cancel=get('cancel'),status=get('status');
  const ride=get('ride');
  const seat=get('seat')??document.createElement('select');
  seat.id='walk-seat';
  seat.setAttribute('aria-label',english?'Seat or standing space':'選擇座位或站位');
  seat.hidden=true;
  seat.replaceChildren(...seatKeys.map(key=>{
    if(key==='aisle')return new Option(english?'Stand in aisle':'中央走道站位',key);
    const left=key.endsWith('A');
    return new Option(key+' · '+(english?(left?'Left':'Right'):(left?'左窗':'右窗')),key);
  }));
  action.before(seat);
  let origin,trip,seconds=0,last;
  const line=stop=>stop.kind==='bus'?'B1':t('環島列車');
  function clear(){
    trip=origin=last=null;
    walker.onBoard=false;
    walker.cabin=null;
    walker.expressSeconds=null;
    card.hidden=seat.hidden=true;
    seat.disabled=action.disabled=false;
  }
  // Show the actual door time before committing to a trip. A westbound
  // visitor must not count down to an eastbound call at the same kerb.
  let lastCall,callFrom,callTo,callTime=-Infinity,expiry=-Infinity;
  function departure(){
    if(!origin||trip)return;
    if(lastCall && callFrom===origin && callTo===to.value && seconds>=callTime && seconds<expiry)return;
    callFrom=origin;callTo=to.value;callTime=seconds;expiry=seconds+.25;
    const route=boardingHint(origin,Number(to.value),seconds,english,scene.walkStill===true);
    const text=line(origin)+' · '+t(origin.name)+' · '+route;
    if(text!==lastCall)leg.textContent=lastCall=text;
  }
  on(to,'change',()=>{
    if(!origin||trip)return;
    departure();
    status.textContent=t(walkStop(origin.kind,Number(to.value)).name)+' · '+leg.textContent;
  });
  action.setAttribute('aria-describedby',leg.id);
  function station(stop){
    if(origin===stop)return;
    const cancelled=!!trip;
    clear();
    if(cancelled)status.textContent=t('等車已取消');
    if(!stop)return;
    origin=stop;
    card.className='';
    card.hidden=to.hidden=false;
    cancel.hidden=true;
    action.disabled=false;
    const next=planRide(stop,seconds).to;
    const destinations=walkStops.filter(s=>s.kind===stop.kind && s!==stop);
    if(stop.kind==='train')destinations.sort((a,b)=>
      (a.index-next+destinations.length+1)%(destinations.length+1)-
      (b.index-next+destinations.length+1)%(destinations.length+1));
    to.replaceChildren(...destinations.map(s=>new Option(t(s.name),String(s.index))));
    to.value=String(next);
    lastCall=null;
    departure();
    action.textContent=t(stop.kind==='bus'?'搭乘 B1':'搭乘環島列車');
    status.textContent=leg.textContent+' · '+action.textContent;
  }
  function approach(){
    if(!walker.onBoard)station(nearbyStop(walker.feet,walker.area));
  }
  function finish(index){
    const target=walkStop(origin.kind,index);
    const exit=stopLanding(target,ground);
    const back=origin;
    clear();
    if(exit){
      land(target,exit);
      status.textContent=(english?'Arrived at ':'已抵達 · ')+t(target.name);
    }else{
      // The walker remains anchored at the boarding platform until a
      // verified, step-free landing is available.
      land(back,null);
      status.textContent=t('站點暫時無法通行');
    }
  }
  function update(still){
    const state=trip.state;
    walker.expressSeconds=trip.expressSeconds;
    if(still)return finish(state.destination);
    if(state.phase==='arrived'){
      if(!walker.onBoard || ride.value!=='passenger' || trip.exitTime>=exitDuration)return finish(state.destination);
      if(last!==state){
        seat.disabled=action.disabled=true;
        leg.textContent=status.textContent=(english?'Alighting at ':'下車中 · ')+t(walkStop(state.kind,state.destination).name);
        last=state;
      }
      return;
    }
    const waiting=state.phase==='waiting';
    if(!waiting && !walker.onBoard){
      walker.cabin=walkCabin(trip);
      seat.value=walker.cabin.key;
      walker.onBoard=true;
      embark(state.kind);
    }
    const changed=!last||state.phase!==last.phase||state.from!==last.from;
    if(!changed && last.remaining===state.remaining)return;
    last=state;
    const next=t(walkStop(state.kind,state.to).name);
    const target=t(walkStop(state.kind,state.destination).name);
    const label=t(waiting?'候車中':state.phase==='boarding'?'發車倒數':'下一站');
    const heading=line(origin)+(state.phase==='riding'&&target===next?'':' → '+target)+' · '+label+(state.phase==='riding'?' '+next:'');
    if(changed){
      to.hidden=true;
      card.className=waiting?'waiting':'aboard';
      cancel.hidden=!waiting;
      seat.hidden=waiting;
      action.hidden=false;
      action.disabled=trip.requested;
      action.textContent=waiting?t('略過候車'):trip.requested?(english?'Requested':'已預約下車'):(english?'Request stop':'預約下站下車');
      status.textContent=heading;
    }
    leg.textContent=heading+' '+state.remaining+(english?' s':' 秒');
  }
  function use(){
    if(!origin)return false;
    if(!trip){
      trip=journey(origin,Number(to.value),seconds);
      if(!trip)return false;
      walker.held.clear();
      walker.setStick(0,0);
      update(scene.walkStill===true);
    }else if(walker.onBoard){
      if(trip.requestStop()){
        last=null;
        update(false);
        status.textContent=(english?'Stop requested at ':'已預約下車 · ')+t(walkStop(trip.state.kind,trip.state.destination).name);
      }
    }else{
      trip.skipWait(seconds);
      update(scene.walkStill===true);
    }
    focus();
    return true;
  }
  function cancelWait(){
    const stop=origin;
    clear();station(stop);
    status.textContent=t('等車已取消');
    focus();
  }
  on(cancel,'click',cancelWait);
  on(action,'click',use);
  on(seat,'change',()=>{
    if(!walker.cabin || seat.disabled)return;
    walker.cabin.select(seat.value);
    ride.value='passenger';
    ride.dispatchEvent(new Event('change'));
    status.textContent=seat.selectedOptions[0].textContent;
  });
  walker.tickTransit=(clock,still)=>{
    seconds=clock;
    if(!trip)return departure();
    trip.step(clock,still);
    update(still);
  };
  return {clear,approach,use,finishNow:()=>finish(trip.state.destination)};
}
