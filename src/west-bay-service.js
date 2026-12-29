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
