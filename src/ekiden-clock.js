// This edition is deliberately dated. No seasonal timer writes to the ledger.
const minute=60_000,day=1440*minute;
const origin=Date.UTC(2026,11,31,16);
export const seasonEnd=origin+3*day;
export function raceDay(now){
  return now>=origin&&now<seasonEnd?1+Math.floor((now-origin)/day):0;
}
// Relative durations are choreography, not Japanese split times or GPS data.
const weights=[[12,21,15,8,16,11,17],[21,23,21,20,25],[19,21,22,24,23]];
export const teams=[
  ['海風','Sea Breeze',0xd84130],['靛青','Indigo',0x364cb5],
  ['金穗','Amber',0xe59a1b],['翠峰','Jade',0x13896e],
  ['晨曦','Dawn',0xa9458b],['雪松','Cedar',0x2a728a]
];
export const races=weights.map((parts,index)=>{
  const date=origin+day*index,ny=index===0;
  const start=date+(ny?495:420)*minute,finish=date+(ny?770:750)*minute;
  return {id:index+1,date,start,finish,midnight:date+day,offset:index===2?5:0,
    title:['新年驛傳','箱根驛傳・往路','箱根驛傳・復路'][index],
    en:['New Year Relay','Hakone · Outbound','Hakone · Return'][index],
    from:ny?'08:15':'07:00',to:ny?'12:50':'12:30',
    source:ny?'https://www.tbs.co.jp/newyearekiden/live/':'https://www.ntv.co.jp/hakone/',
    splits:teams.map((_,team)=>{
      const sum=parts.reduce((a,b)=>a+b);
      let elapsed=0;
      return [start,...parts.map((w,i)=>{
        elapsed+=w;
        // Small changes in relative order at exchanges. The leading time
        // and all finishing gaps are the same for every client.
        const lag=i===parts.length-1?team*93:team*38+28*Math.sin(i*1.8+team*3.3);
        return start+Math.round((finish-start)*elapsed/sum)+lag*1000;
      })];
    })};
});
export function legAt(splits,time){
  let i=0;
  while(i<splits.length-2&&time>=splits[i+1])i++;
  return i;
}
export function standings(race,time){
  return race.splits.map((splits,team)=>{
    const leg=legAt(splits,time),finish=splits.at(-1),start=splits[leg];
    return {team,leg,finish,progress:leg+Math.min(1,Math.max(0,(time-start)/(splits[leg+1]-start)))};
  }).sort((a,b)=>b.progress-a.progress||a.finish-b.finish);
}
