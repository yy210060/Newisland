import {Vector3} from 'three';
const right=new Vector3(), up=new Vector3(), vertical=new Vector3(0,1,0);

// Align the directional camera to its light-space pixel grid. Even across
// a pan, fixed roofs sample the same texels. Limit the cost on compact GPUs.
export function alignShadow(center, target, direction, pixels, half=22) {
  right.crossVectors(vertical,direction).normalize();
  up.crossVectors(direction,right).normalize();
  center.copy(target);
  const step=2*half/pixels;
  for(const axis of [right,up]){
    const u=axis.dot(target);
    center.addScaledVector(axis,Math.round(u/step)*step-u);
  }
  return center;
}
export function shadowDue(time,last,compact,active,level=0) {
  return active && time-last >= (level ? .18 + level*.05 : compact ? .18 : .10);
}
