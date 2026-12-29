import {morningStaff} from './morning-street.js';
import {streetPerformers} from './street-performers.js';
import {venueHours,schoolReading} from './venue-clock.js';
import { everydayStaff } from './everyday-scenes.js';
import { streetStaff } from './street-shifts.js';
import { visitors } from './ridge-visitors.js';
import {theaterStaff} from './theater-life.js';
import {mountainStaff} from './mountain-duties.js';
import {villageScenes,villageStaff} from './village-duties.js';
import {coastScenes,coastStaff} from './seaside-duties.js';
import {townScenes,townStaff} from './town-life.js';
import {issueScenes} from './issue-life.js';
import {publicScenes} from './shared-work.js';
import {serviceScenes,serviceStaff} from './service-life.js';
import {stationPose,prepareStation,blend,pulse} from './activity-clock.js';
import {campus, campusStudents} from './campus-life.js';
import {courtDrill} from './court-drill.js';
import {classroom} from './classroom.js';

export const scenes={
  ...villageScenes,
  ...coastScenes,
  ...townScenes,
  ...issueScenes,
  ...publicScenes,
  soochow:campus,
  ...serviceScenes,
};
export const additions=[...mountainStaff,...villageStaff,...coastStaff,...townStaff,...serviceStaff,...theaterStaff,...visitors,...streetStaff,...everydayStaff,...campusStudents,...streetPerformers,...morningStaff];
export function prepareActivity(actor){
  const job=actor.job??scenes[actor.island]?.[Number(actor.id.split('-').at(-1))];
  return job?prepareStation(actor,job):null;
}
export function activity(actor,job,time,still,trip=null,signals=null){
  if(actor.island==='learning-island'){
    const hour=signals?.hour??12;
    const coach=actor.role==='coach';
    if(hour<venueHours.school[0] || hour>=venueHours.school[1] || (coach && hour>=schoolReading))return {hidden:true};
    if(hour>=schoolReading){
      // Quiet reading after lessons. Preserve the same seats and aisle as class.
      const study=classroom(actor,51);
      study.beat=still?0:time;
      study.action=actor.role==='teacher'?'watch':'read';
      return study;
    }
    return coach?courtDrill(time,still):classroom(actor,time,still);
  }
  if(!job)return null;
  const gate=actor.island==='airport-island' && actor.role==='traveller';
  // Boarding uses the same departure as the actual plane, including pause.
  const boarding=!still && trip!==null && trip>=49 && trip<60;
  const arriving=!still && trip>=425 && trip<436;
  const local=gate && !still ? (boarding?trip-60:arriving?trip-425:32):time;
  const p=stationPose(actor,job,job.action==='shelter'?local-(signals?.rainStarted??0):local,still);
  if(gate){
    p.hidden=!still && trip!==null && trip>=60 && trip<425;
    p.time=still?0:time;p.beat=still?0:((time%480)+480)%480;
  }
  p.boarding=boarding;
  if(job.carry)p.work=1;
  job.update?.(p,actor,signals);
  if(p.action==='partner'){
    p.eyeY=(.753+((p.seatHeight??.17)-.316)*p.sit-(p.bend??0))*actor.scale;
    p.recline=(.134*p.sit-.018)*actor.scale;
  }
  return p;
}

// During the shared 40-second demonstration both people are at the table
// from seconds 10–30. Leave the handoff itself free to watch the object.
export function exchangeGaze(p,peer,lead){
  if(p.still || p.action!=='partner' || peer.action!=='partner' || p.work<1 || peer.work<1)return;
  const t=p.beat%40;
  // The person with a raised hand takes the first turn. Their listener
  // looks up a moment later and nods once, then the roles reverse.
  const first=pulse(t,10.6,15.9,.6),second=pulse(t,23.1,28.8,.6);
  if(!first&&!second)return;
  const onset=first?10.6:23.1, speaking=lead===Boolean(first);
  const local=t-onset-(speaking?0:.37);
  p.attention=(first+second)*blend(local,0,.55);
  p.nod=speaking?0:.165*pulse(local,2.44,3.16,.33);
  p.speech=speaking?pulse(local,.5,2.66,.32)+pulse(local,3.48,4.54,.25):0;
  // Use both actual seated/standing eye heights, including the teacher
  // leaning down towards the seated pupil and the wheelchair seat height.
  p.gazePitch=Math.atan2(p.eyeY-peer.eyeY,Math.hypot(p.x-peer.x,p.z-peer.z)+p.recline+peer.recline);
}
