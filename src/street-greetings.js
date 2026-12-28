import {memorialIsland} from './islands.js';

// All inputs are drawn from the walkers' current frame. Keep one unpaired
// passer-by per cell, so a queue never becomes a quadratic pair search.
const distance=2.55;
const cellKey=(x,z)=>x*4096+z;
const cooldown=24000;
const replyDelay=290;
export function streetGreetings() {
  const cells=new Map(), exchanges=new Map();
  let now=0, sampleAt=0, sampling=false, interrupted=-Infinity;
  function begin(time,enabled){
    if(time<now){
      exchanges.clear();
      sampleAt=time;
      interrupted=-Infinity;
    }
    // Interrupt both turns without replaying the same greeting when the
    // room closes, the camera returns, or motion is re-enabled.
    if(!enabled || time-now>1800)interrupted=now;
    now=time;
    sampling=enabled && now>=sampleAt;
    if(sampling){
      cells.clear();
      sampleAt=now+200;
    }
  }
  function pair(person,point,angle){
    const x=Math.floor(point.x/distance),z=Math.floor(point.z/distance);
    const sine=Math.sin(angle),cosine=Math.cos(angle);
    for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
      const key=cellKey(i,j),other=cells.get(key);
      if(!other || Math.abs(point.y-other.point.y)>.28)continue;
      const dx=other.point.x-point.x,dz=other.point.z-point.z;
      const d2=dx*dx+dz*dz;
      if(d2<.89 || d2>distance*distance)continue;
      const familiar=person.home===other.person.home || person.job.at===other.person.job.at;
      // Friends recognise one another walking in line. Strangers only nod
      // when both are approaching or alongside one another.
      if(!familiar && (dx*sine+dz*cosine<-.14 || dx*other.sine+dz*other.cosine>.14))continue;
      const d=Math.sqrt(d2);
      const first={start:now,at:now,bearing:(dx*cosine-dz*sine)/d,familiar};
      const reply={start:now,at:now+replyDelay,bearing:(dz*other.sine-dx*other.cosine)/d,familiar};
      exchanges.set(person.id,first);
      exchanges.set(other.person.id,reply);
      cells.delete(key);
      return;
    }
    cells.set(cellKey(x,z),{person,point,sine,cosine});
  }
  function pass(person,point,angle){
    if((point.x-memorialIsland.x)**2+(point.z-memorialIsland.z)**2<(memorialIsland.radius+2)**2)return;
    const previous=exchanges.get(person.id);
    if(previous && now-previous.start<cooldown){
      if(previous.start>interrupted && now>=previous.at && now-previous.at<1650)return previous;
      return;
    }
    if(sampling)pair(person,point,angle);
  }
  return {begin,pass};
}
