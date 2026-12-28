// Distant actors on small screens share the pose work across frames. Keep
// tracking an actual stride (or pedal) phase, never extrapolate from speed.
// Sample early on a fast step or turn instead of waiting for the next slot.
export function reusePose(sample, seconds, index, gait, phase=gait.phase) {
  // At rest only the breathing and posture need sampling. The golden
  // ratio offset prevents a line of neighbours hitting a slot together.
  const rate=gait.motion>.08 ? 13 : 6;
  const tick=Math.floor(seconds*rate+index*.618);
  if (sample.rate===rate && sample.tick===tick && seconds>=sample.at &&
      Math.abs(phase-sample.phase)<1.16 && Math.abs(gait.angle-sample.angle)<.08) return true;
  sample.rate=rate;
  sample.tick=tick;
  sample.at=seconds;
  sample.phase=phase;
  sample.angle=gait.angle;
  return false;
}

// Retain the same rig. Only its local pose can be reused. The world-space
// origin always follows the actual walk point, including on a slope.
export function holdResident(rig, seconds, index, point, gait, mode, outfit, guestOutfit) {
  const sample=rig.lastPose ??= {};
  const unchanged=sample.mode===mode && sample.outfit===outfit &&
    sample.guestOutfit===guestOutfit && sample.inBed===gait.inBed;
  const repeat=reusePose(sample,seconds,index,gait,mode==='bike'?gait.pedal:gait.phase);
  if(!unchanged || !repeat){
    sample.mode=mode;
    sample.outfit=outfit;
    sample.guestOutfit=guestOutfit;
    sample.inBed=gait.inBed;
    return false;
  }
  rig.model.position.copy(point);
  rig.model.position.y+=sample.lift;
  rig.model.rotation.y=gait.angle+sample.turn;
  return true;
}

// Rigid motion of last frame's distant paws and ears. Preserve their scales,
// colours, joint orientations and IDs. The head anchor is computed separately
// every frame. Each instance index here belongs to a single animal.
export function shiftParts(batch, index, count, dx, dy, dz) {
  if (!dx && !dy && !dz) return;
  const array=batch.instanceMatrix.array;
  let offset=index*count*16+12;
  for(let i=0;i<count;i++,offset+=16){
    array[offset]+=dx;
    array[offset+1]+=dy;
    array[offset+2]+=dz;
  }
}
