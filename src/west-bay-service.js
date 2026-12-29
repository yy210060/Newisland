import {lap,stations} from './rail-data.js';

// Each departure from the hospital connects with every other
// Childhood train. Allow 84s at West Bay for alighting, two 12s lifts,
// the footbridge and a short platform wait even at the walking speed of
// the step-free itinerary. The train and lifts keep their own clocks.
export const westNames=['社區醫院','西灣轉運中心','共學學校','海風摩天輪'];
export const westPeriod=2*lap;
const connection=stations.find(s=>s.island==='children').arrival-84;
const running=[37,38,39];
export const calls=[{stop:0,leave:connection-running[0],next:1,leg:0}];
// Both directions keep the same running times. The hospital layover
// absorbs the remaining time after the return from the Ferris Wheel.
for(const [stop,wait,next] of [[1,12,2],[2,10,3],[3,12,2],[2,10,1],[1,12,0]]){
  const prev=calls.at(-1);
  const arrive=prev.leave+running[prev.leg];
  calls.push({stop,arrive,leave:arrive+wait,next,leg:Math.min(stop,next)});
}
const first=calls.at(-1).leave+running[0]-westPeriod;
calls[0].arrive=first;
const outward=calls[1].leave,inward=calls.at(-1).leave;
export function westService(seconds){
  const t=((seconds-first)%westPeriod+westPeriod)%westPeriod+first;
  const index=calls.findLastIndex(call=>t>=call.arrive);
  const call=calls[index], end=calls[index+1]?.arrive??westPeriod+first;
  const atStop=t<call.leave;
  const toWheel=index<3;
  return { ...call, atStop, toWheel, t, end, index,
    remaining:Math.ceil((atStop?call.leave:end)-t),
    nextWest:Math.ceil((t<outward?outward:t<inward?inward:westPeriod+outward)-t)
  };
}
export function westDepartures(seconds){
  return calls.map(({stop,arrive,leave,next},i)=>{
    const wait=((leave-seconds)%westPeriod+westPeriod)%westPeriod || westPeriod;
    // One clock for departure lists and arrival displays. The countdown
    // reaches zero only while the bus is actually at that berth.
    const eta=Math.max(0,Math.ceil(wait-(leave-arrive)));
    return {stop,next,wait:Math.ceil(wait),eta,boarding:eta===0,terminal:i<3?3:0};
  }).sort((a,b)=>a.wait-b.wait);
}

// Taipei civil time (UTC+8). These are service names in the simulation,
// not changes to the shared departure clock. Each direction has its own
// actual last daytime bus, followed one regular interval later by a night bus.
const hourMs=3600000, dayMs=24*hourMs, interval=westPeriod*1000;
export function westBand(now){
  if(!Number.isFinite(now))return null;
  const hour=new Date(now+8*hourMs).getUTCHours();
  if(hour<6 || hour>=22)return 'night';
  if(hour>=7 && hour<9)return 'morning';
  if(hour>=17 && hour<19)return 'evening';
  return 'day';
}

export function westServiceWindow(seconds,now){
  if(!Number.isFinite(seconds) || !Number.isFinite(now))return null;
  const epoch=Math.round(now-seconds*1000);
  // A service day starts at 06:00 Taipei time. At midnight keep showing
  // the same night departures until the following morning.
  const start=Math.floor((now+2*hourMs)/dayMs)*dayMs-2*hourMs;
  const routes=calls.filter(c=>c.stop===1).map(call=>{
    const origin=epoch+call.leave*1000;
    const atOrAfter=t=>origin+Math.ceil((t-origin)/interval)*interval;
    const night=atOrAfter(start+16*hourMs);
    return {terminal:call.next>1?3:0,next:atOrAfter(Math.floor(now)+1),
      last:night-interval,night,morning:atOrAfter(start+dayMs)};
  });
  return {band:westBand(now),routes};
}
