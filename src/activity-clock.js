// All timings use the shared simulation clock. A hidden scene can be sampled
// directly when it returns, including in the middle of a handoff.
export const cycle=(t,d=240)=>((t%d)+d)%d;
export const blend=(t,a,b)=>{
  const u=Math.max(0,Math.min(1,(t-a)/(b-a)));
  return u*u*(3-2*u);
};
export const pulse=(t,a,b,edge=.6)=>blend(t,a,a+edge)*(1-blend(t,b-edge,b));
export const mix=(a,b,f)=>a+(b-a)*f;
export const turn=(a,b,f)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*f;

// A fixed workstation, with an unobstructed excursion to a second mark.
// Stand before turning and walk along the same segments in reverse on return.
export function stationPose(actor, job, seconds, still){
  const {action,seat,period=120,away=13,offset=actor.departure}=job;
  const t=still ? period*.54 : cycle(seconds-offset,period);
  const time=still?0:seconds, beat=still?0:cycle(seconds,480);
  const points=job.path??actor.points;
  const [x,z]=points[0], angle=job.angle??actor.facing;
  const p={x,z,angle,phase:0,motion:0,sit:0,action,beat,job,still,work:1,time};
  const remaining=Math.min(t,period-t);
  const stop=job.fixed?0:away/2;
  const atHome=job.fixed?10:remaining-stop;
  p.station={x,z,angle};
  p.work=blend(atHome,1.8,2.55);
  p.sit=seat?blend(atHome,.68,1.8):0;
  if (job.fixed || atHome>=.68)return p;
  const returning=t<period/2;
  const route=job.legs;
  const d=Math.min(stop,Math.max(0,-atHome));
  let cursor=0;
  for(let j=0;j<route.length;j++){
    const {dx,dz,length,heading,duration}=route[j];
    const prev=j?route[j-1].heading:angle;
    if(d<=cursor+duration){
      const f=Math.max(0,(d-cursor)/duration);
      const u=f<.1?f*f/.18:f>.9?1-(1-f)**2/.18:(f-.05)/.9;
      p.x=points[j][0]+dx*u;p.z=points[j][1]+dz*u;
      const face=heading+(returning?Math.PI:0);
      const before=j?prev+(returning?Math.PI:0):angle;
      p.angle=turn(before,face,blend(j?d-cursor:.68-atHome,0,j?.36:.68));
      p.motion=Math.min(1,f*10,(1-f)*10);
      p.phase=(returning?-1:1)*u*length*2*Math.PI/(actor.scale*.72);
      p.action='walk';
      return p;
    }
    cursor+=duration;
  }
  const last=route.at(-1);
  [p.x,p.z]=points.at(-1);
  p.angle=turn(last.heading+(returning?Math.PI:0),job.look??last.heading,blend(d-cursor,0,.74));
  p.work=blend(d-cursor,.74,1.4);
  p.action=job.break??'watch';
  return p;
}

export function prepareStation(actor,config){
  const job={...config};
  const points=job.path??actor.points;
  job.legs=points.slice(1).map(([x,z],i)=>{
    const dx=x-points[i][0],dz=z-points[i][1],length=Math.hypot(dx,dz);
    return {dx,dz,length,heading:Math.atan2(dx,dz),duration:length/(job.pace??.68)+.26};
  });
  job.away=Math.max(job.away??13,job.legs.reduce((n,l)=>n+2*l.duration,4.5));
  return job;
}
