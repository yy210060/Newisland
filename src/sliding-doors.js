import { Vector3, MathUtils } from 'three';
import { taipeiHour, venueHours } from './venue-clock.js';

// Panels share the existing wall, window and handle batches. Only change
// matrix translations when the sensor changes. No per-frame scene traversal.
export function entranceSensors(landmarks) {
  const doors = [];
  landmarks.traverse(group=>{
    const workshop = group.userData.workshopTrack;
    const eye=workshop ?? group.userData.doorSensor;
    if(!eye)return;
    const center=new Vector3(...eye).applyMatrix4(group.matrixWorld);
    const batches=group.children.filter(m=>m.userData.sliding);
    doors.push({center,batches,open:0,hold:0,workshop});
  });
  const [start,end] = venueHours['souvenir-shop'];
  return (points,elapsed,reduce=false,now)=>{
    // Open for ventilation in business hours. An actual customer, including
    // one finishing a late visit, always has priority over closing time.
    const hour = Number.isFinite(now) ? taipeiHour(now) : 0;
    const vent = .52*MathUtils.smoothstep(Math.min(hour-start,end-hour),0,.04);
    for(const door of doors){
      const {center,open}=door;
      const approaching=points.some(p=>Math.abs(p.x-center.x)<.64 && Math.abs(p.y-center.y)<.38 && Math.abs(p.z-center.z)<1.12);
      door.hold=approaching ? .50 : Math.max(0,door.hold-elapsed);
      const target=door.hold>0?1:door.workshop?vent:0;
      if (target===open) continue;
      door.open=reduce?target:MathUtils.clamp(target,open-2.75*elapsed,open+4.6*elapsed);
      const amount=MathUtils.smoothstep(door.open,0,1);
      for(const batch of door.batches){
        for(const {index,x,slide} of batch.userData.sliding) batch.instanceMatrix.array[index*16+12]=x+amount*slide;
        batch.instanceMatrix.needsUpdate=true;
      }
    }
  };
}
