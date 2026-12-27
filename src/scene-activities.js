import {stationPose,prepareStation} from './activity-clock.js';
import {campus} from './campus-life.js';
import {courtDrill} from './court-drill.js';
import {classroom} from './classroom.js';

export const scenes={
  soochow:campus,
};
export const additions=[];
export function prepareActivity(actor){
  const job=actor.job??scenes[actor.island]?.[Number(actor.id.split('-').at(-1))];
  return job?prepareStation(actor,job):null;
}
export function activity(actor,job,time,still){
  if(actor.island==='learning-island'){
    return actor.role==='coach'?courtDrill(time,still):classroom(actor,time,still);
  }
  if(!job)return null;
  const p=stationPose(actor,job,time,still);
  job.update?.(p,actor);
  return p;
}
