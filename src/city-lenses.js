import { MathUtils } from 'three';
import { observationPlots } from './city-observations.js';
import { groundById } from './islands.js';
import { hallPoint } from './west-bay.js';

// Anchor each camera to the actual street furniture. Reach and elevation
// differ between overhead exhibits and covered booths with a low fascia.
// [horizontal turn in degrees, reach, rise, height of target, vertical FOV]
const settings={
  seminar:[15,1.17,.74,2.19,72],
  interchange:[-27,5.5,1.39,3.01,54],
  gender:[-21,2.92,.99,2.31,46],
  justice:[16,2.75,.68,2.57,49],
  migration:[-12,3.12,.49,2.54,47],
  disability:[-26,4.07,2.03,2.14,48],
  children:[-20,3.88,3.72,1.82,52],
  // Look past the courtyard awnings and the rain garden after the street setbacks.
  expression:[39,2.97,.89,2.56,50],
  labor:[-19,2.72,.58,2.46,46],
  indigenous:[-21,3.25,1.94,2.29,49],
  housing:[-8,1.69,.37,2.32,53],
  environment:[5,2.96,1.4,2.52,50]
};

function target(id,y) {
  if (id==='interchange') return hallPoint(-62.43,30.07,y);
  const island=groundById.get(id==='seminar'?'soochow':id);
  const [x,z]=id==='seminar'?[-4.09,8.21]:observationPlots[id];
  return {x:island.x+x,y,z:island.z+z};
}
export const cityLenses=new Map(Object.entries(settings).map(([id,[angle,reach,rise,y,fov]])=>
  ['close-'+id,{center:target(id,y),tight:id==='housing'||id==='seminar',angle:angle*Math.PI/180,reach,rise,fov}]));

export function streetDetail(viewpoint,ratio,eye,focus) {
  const {center,angle,reach,rise,fov}=viewpoint;
  const narrow=1-MathUtils.smoothstep(ratio,.45,1.33);
  const distance=reach*(1+(viewpoint.tight?0:.32)*narrow);
  eye.set(center.x+Math.sin(angle)*distance,center.y+rise*(1+(viewpoint.tight?0:.32)*narrow),center.z+Math.cos(angle)*distance);
  focus.copy(center);
  return Math.min(96,fov+(viewpoint.tight?35:26)*narrow);
}
