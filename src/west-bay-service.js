// Simulated seconds relative to the shared railway epoch. B1 runs both
// ways with the same vehicle, including a change of cab at the pier.
export const westNames=['社區醫院','西灣轉運中心','共學學校','海風摩天輪'];
export const westPeriod=266;
export const calls=[
  {stop:0,arrive:-12,leave:0,next:1,leg:0},
  {stop:1,arrive:33,leave:45,next:2,leg:1},
  {stop:2,arrive:78,leave:86,next:3,leg:2},
  {stop:3,arrive:121,leave:133,next:2,leg:2},
  {stop:2,arrive:168,leave:176,next:1,leg:1},
  {stop:1,arrive:209,leave:221,next:0,leg:0}
];
export function westService(seconds){
  const t=((seconds+12)%westPeriod+westPeriod)%westPeriod-12;
  const index=calls.findLastIndex(call=>t>=call.arrive);
  const call=calls[index], end=calls[index+1]?.arrive??westPeriod-12;
  const atStop=t<call.leave;
  const toWheel=index<3;
  return { ...call, atStop, toWheel, t, end, index,
    remaining:Math.ceil((atStop?call.leave:end)-t),
    nextWest:Math.ceil((t<45?45:t<221?221:westPeriod+45)-t)
  };
}
export function westDepartures(seconds){
  return calls.map(({stop,arrive,leave,next},i)=>{
    const wait=((leave-seconds)%westPeriod+westPeriod)%westPeriod || westPeriod;
    return {stop,next,wait:Math.ceil(wait),boarding:wait<=leave-arrive,terminal:i<3?3:0};
  }).sort((a,b)=>a.wait-b.wait);
}
