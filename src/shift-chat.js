import {villageResidents} from './citizens.js';
import {pulse} from './activity-clock.js';

// In these workshops the order of the staff roster is also the left-to-right
// order of the workstations. Talk across one gap only. The shop has separate
// workstations behind counters, so its clerks keep serving customers.
const workplaces=new Map();
for(const {id,job} of villageResidents){
  if(job.at==='village-store')continue;
  if(!workplaces.has(job.at))workplaces.set(job.at,[]);
  workplaces.get(job.at).push(id);
}
const pairs=[];
for(const [site,staff] of workplaces)for(let i=1;i<staff.length;i++){
  const a=staff[i-1],b=staff[i];
  pairs.push({site,a,b});
}

// Derive both sides from the same overlap, so a visit midway through a
// conversation sees the same speaker and no one waits past their shift.
export function officeHours(){
  const turns=new Map(), colleagues=pairs.map(pair=>({...pair,left:{side:1},right:{side:-1}}));
  return (states,now,enabled)=>{
    turns.clear();
    if(enabled)for(const pair of colleagues){
      const {a,b,left,right,site}=pair;
      const first=states.get(a),second=states.get(b);
      if(first?.phase!=='work'||second?.phase!=='work'||first.destination!==site||second.destination!==site||
         turns.has(a)||turns.has(b))continue;
      const start=Math.max(first.startsAt,second.startsAt),end=Math.min(first.endsAt,second.endsAt);
      const time=(now-start)*.001-7;
      if(time<0||time>=8||end-start<22000)continue;
      left.t=right.t=time;
      left.lead=first.startsAt<second.startsAt;
      right.lead=!left.lead;
      turns.set(a,left);
      turns.set(b,right);
    }
    return turns;
  };
}

export function talkAtWork(p,{side,t,lead}){
  const turn=pulse(t,0,8,.84);
  const beat=t-(lead?0:3.45);
  const speak=pulse(beat,.86,3.78,.54);
  const listen=t-(lead?3.45:0);
  const nod=pulse(listen,2.12,2.91,.31)+.6*pulse(listen,2.98,3.48,.25);
  p.watch=p.reach=0;
  p.look=0;
  p.yaw=.68*side*turn;
  p.pitch=.16*nod+.032*Math.sin(beat*5)*speak;
  p.lean=-side*.043*turn;
  p.lift=.62*speak;
  p.wave=.48*Math.sin(beat*4)*speak;
}
