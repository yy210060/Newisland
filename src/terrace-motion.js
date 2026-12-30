import { MathUtils, Vector3 } from 'three';
import { groundById } from './islands.js';
import { terraces, terraceBase, treadHeight, turnWidth } from './terraces.js';

// Use the actual location, even when both ends of the trip have stairs,
// or the traveller changes from rail or scooter to walking mid-journey.
const entrances = Object.values(terraces).map(t => {
  const {x,z} = groundById.get(t.island);
  return {
    t, x:x+t.x, z, run:(t.bottom-.32-t.top)/t.steps,
    lotX:x+t.lot[0], lotZ:z+t.lot[1],
    left:x+t.x-t.width/2-.55, right:x+t.last+turnWidth+.04,
    front:z+t.bottom+.60, back:z+t.door-.10,
    apron:new Vector3(x+t.x,terraceBase,z+t.bottom)
  };
});

export function entranceAt(point) {
  if (point.y < terraceBase-.05 || point.y > terraceBase+.85) return;
  for (const site of entrances) {
    if (point.x>=site.left && point.x<=site.right && point.z>=site.back && point.z<=site.front) return site;
  }
}

// Pets follow the public ring only. Hold the same rendezvous point while
// their owner turns back and forth on a ramp or moves around inside.
export function petDestination(point) {
  const entrance=entranceAt(point);
  if (entrance) return entrance.apron;
  for (const site of entrances) {
    if (Math.abs(point.x-site.lotX)<=site.t.lot[2]/2 && Math.abs(point.z-site.lotZ)<=site.t.lot[3]/2) return site.apron;
  }
  return point;
}

// One footfall per tread. Ease into the stair rhythm from the flat landing
// so the leading foot can lift before reaching the first vertical face.
export function stairRhythm(site, point, gait) {
  if (!site || Math.abs(point.x-site.x)>.12) return;
  const { t, run } = site, z=point.z-site.z;
  const blend=MathUtils.smoothstep(Math.min(z-t.top+.34,t.bottom-z),0,.31);
  if (!blend || Math.abs(Math.cos(gait.angle))<.7) return;
  const direction=Math.sign(Math.cos(gait.angle));
  const turn=(direction>0?0:Math.PI)-gait.angle;
  gait.angle+=Math.atan2(Math.sin(turn),Math.cos(turn))*blend;
  // Stance lasts 1.22 treads, centred on the middle of a tread.
  const clock=direction*(z-t.top)/run+.11;
  const offset=clock*Math.PI-gait.phase;
  gait.phase+=Math.atan2(Math.sin(offset),Math.cos(offset))*blend;
  return { t, run, clock, direction, blend };
}

export function stairFoot(rhythm, side, point, scale, plant, step) {
  const { t, run, clock, direction, blend }=rhythm;
  const elapsed=MathUtils.euclideanModulo(clock+(side>0?1:0),2);
  const start=t.top+direction*(clock-elapsed+.5)*run;
  const from=treadHeight(t,start), to=treadHeight(t,start+direction*2*run);
  // Lead with the knee on ascent, keep the heel high until the toes have
  // cleared the edge on descent. The same targets drive both character rigs.
  const swing=(elapsed-1.22)/.78;
  const weight=direction<0 ? MathUtils.smoothstep(swing,0,.43) : MathUtils.smoothstep(swing,.57,1);
  plant.height=(MathUtils.lerp(from,to,weight)+.006-point.y)*blend/scale;
  // On short treads keep the uphill edge of a pitched shoe off the riser.
  const clearance=direction*Math.max(0,.32-run)*.45/scale;
  plant.reach=MathUtils.lerp(plant.reach,step.reach-.041+clearance,blend);
  plant.offset*=1-blend;
  plant.planted=false;
}
