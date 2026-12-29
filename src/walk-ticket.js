import {english,t} from './language.js';
import {journey,planRide} from './walk-ride.js';
import {walkStop,walkStops,nearbyStop,stopLanding} from './walk-stops.js';

export function stopId(stop){
  return stop.kind==='bus'?'b1-'+stop.index:'station-'+stop.area;
}

// Keep timetable time separate from animation frames and from real resident
// journeys. Only the visitor's camera can opt into skipping a platform wait.
export function walkTicket({get,on,walker,scene,ground,focus,embark,land}){
  const card=get('ticket'),to=get('destination'),leg=get('leg'),action=get('board');
  const cancel=get('cancel'),status=get('status');
  let origin,trip,seconds=0,last,leaving=false;
  const line=stop=>stop.kind==='bus'?'B1':t('環島列車');
  function clear(){
    trip=origin=last=null;
    leaving=walker.onBoard=false;
    walker.expressSeconds=null;
    card.hidden=true;
  }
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
    leg.textContent=line(stop)+' · '+t(stop.name);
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
      status.textContent=t('已抵達')+' · '+t(target.name);
    }else{
      // The walker remains anchored at the boarding platform until a
      // verified, step-free landing is available.
      land(back,null);
      status.textContent=t('站點暫時無法通行');
    }
  }
  function update(still){
    const state=trip.state;
    if(still || state.phase==='arrived')return finish(leaving?last?.to??state.to:state.destination);
    if(leaving && state.from!==last?.from)return finish(last.to);
    const waiting=state.phase==='waiting';
    walker.expressSeconds=trip.expressSeconds;
    if(!waiting && !walker.onBoard){
      walker.onBoard=true;
      embark(state.kind);
    }
    const changed=!last||state.phase!==last.phase||state.from!==last.from;
    if(!changed && last.remaining===state.remaining)return;
    last=state;
    const next=t(walkStop(state.kind,state.to).name);
    const target=t(walkStop(state.kind,state.destination).name);
    const label=t(waiting?'候車中':state.phase==='boarding'?'發車倒數':'下一站');
    const heading=line(origin)+' → '+target+' · '+label+(state.phase==='riding'?' '+next:'');
    if(changed){
      to.hidden=true;
      card.className=waiting?'waiting':'travelling';
      cancel.hidden=!waiting;
      action.hidden=false;
      action.textContent=t(waiting?'略過候車':leaving?'到站下車':'下站下車');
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
      leaving=true;
      action.disabled=true;
      status.textContent=action.textContent=t('到站下車');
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
  walker.tickTransit=(clock,still)=>{
    seconds=clock;
    if(!trip)return;
    trip.step(clock,still);
    update(still);
  };
  return {clear,approach,use,finishNow:()=>finish(trip.state.destination)};
}
