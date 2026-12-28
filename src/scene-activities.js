import {mountainStaff} from './mountain-duties.js';
import {villageScenes,villageStaff} from './village-duties.js';
import {coastScenes,coastStaff} from './seaside-duties.js';
import {townScenes,townStaff} from './town-life.js';
import {issueScenes} from './issue-life.js';
import {publicScenes} from './shared-work.js';
import {serviceScenes,serviceStaff} from './service-life.js';
import {stationPose,prepareStation} from './activity-clock.js';
import {campus} from './campus-life.js';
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
export const additions=[...mountainStaff,...villageStaff,...coastStaff,...townStaff,...serviceStaff];
export function prepareActivity(actor){
  const job=actor.job??scenes[actor.island]?.[Number(actor.id.split('-').at(-1))];
  return job?prepareStation(actor,job):null;
}
export function activity(actor,job,time,still,trip=null){
  if(actor.island==='learning-island'){
    return actor.role==='coach'?courtDrill(time,still):classroom(actor,time,still);
  }
  if(!job)return null;
  const gate=actor.island==='airport-island' && actor.role==='traveller';
  // Boarding uses the same departure as the actual plane, including pause.
  const boarding=!still && trip!==null && trip>=49 && trip<60;
  const arriving=!still && trip>=425 && trip<436;
  const local=gate && !still ? (boarding?trip-60:arriving?trip-425:32):time;
  const p=stationPose(actor,job,local,still);
  if(gate){
    p.hidden=!still && trip!==null && trip>=60 && trip<425;
    p.time=still?0:time;p.beat=still?0:((time%480)+480)%480;

  }
  p.boarding=boarding;
  if(job.carry)p.work=1;
  job.update?.(p,actor);
  return p;
}
