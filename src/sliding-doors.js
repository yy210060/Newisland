import { Vector3, MathUtils } from 'three';

// Panels share the existing wall, window and handle batches. Only change
// matrix translations when the sensor changes. No per-frame scene traversal.
export function entranceSensors(landmarks) {
  const doors = [];
  landmarks.traverse(group=>{
    const eye=group.userData.doorSensor;
    if(!eye)return;
    const center=new Vector3(...eye).applyMatrix4(group.matrixWorld);
    const batches=group.children.filter(m=>m.userData.sliding);
    doors.push({center,batches,open:0,hold:0});
  });
  return (points,elapsed,reduce=false)=>{
    for(const door of doors){
      const {center,open}=door;
      const approaching=points.some(p=>Math.abs(p.x-center.x)<.64 && Math.abs(p.y-center.y)<.38 && Math.abs(p.z-center.z)<1.12);
      door.hold=approaching ? .50 : Math.max(0,door.hold-elapsed);
      const target=door.hold>0?1:0;
      if (target===open) continue;
      door.open=reduce?target:MathUtils.clamp(open+(target?4.6:-2.75)*elapsed,0,1);
      const amount=MathUtils.smoothstep(door.open,0,1);
      for(const batch of door.batches){
        for(const {index,x,slide} of batch.userData.sliding) batch.instanceMatrix.array[index*16+12]=x+amount*slide;
        batch.instanceMatrix.needsUpdate=true;
      }
    }
  };
}
