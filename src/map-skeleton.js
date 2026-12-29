import {deskReach, supperReach} from './resident-manner.js';
import { gestureHand } from './life-gestures.js';
import { Vector3, MathUtils } from 'three';

// Reusable joint positions for the instanced crowd. Each chain is solved in
// local coordinates before the whole skeleton is rotated and scaled once.
function chain(upper, lower, bend) {
  const root = new Vector3(), joint = new Vector3(), end = new Vector3();
  const axis = new Vector3(), pole = new Vector3();
  function solve(x, y, z, tx, ty, tz, lying = false) {
    root.set(x, y, z);
    axis.set(tx - x, ty - y, tz - z);
    const length = axis.length();
    if (length < 1e-6) axis.set(0, -1, 0);
    else axis.divideScalar(length);
    const d = MathUtils.clamp(length, Math.abs(upper - lower) + .001, upper + lower - .001);
    end.copy(root).addScaledVector(axis, d);
    // Knees bend forward, elbows backward. Rotate the bend plane with the bed.
    pole.set(0, lying ? bend : 0, lying ? 0 : bend);
    if (Math.abs(pole.dot(axis)) > .999) pole.set(0, -1, 0);
    pole.addScaledVector(axis, -pole.dot(axis)).normalize();
    const along = (upper * upper - lower * lower + d * d) / (2 * d);
    joint.copy(root).addScaledVector(axis, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, upper * upper - along * along)));
  }
  return { root, joint, end, solve };
}

export function mapSkeleton() {
  return [-1, 1].map(side => ({
    side, arm: chain(.176, .149, -1), leg: chain(.184, .186, 1)
  }));
}

export function poseMapSide({ side, arm, leg }, mode, gait, motion, plant, step, reading) {
  const hip = side * .097, shoulder = side * .215;
  if (mode === 'rest') {
    leg.solve(hip, .17, -.12, hip, .17, -.49, true);
    arm.solve(shoulder, .17, .15, shoulder, .17, -.175, true);
  } else if (mode === 'bike') {
    const phase = gait.pedal + (side === 1 ? 0 : Math.PI);
    leg.solve(hip, .34, -.073, hip, .155 + Math.sin(phase) * .074, .041 + Math.cos(phase) * .081);
    arm.solve(shoulder, .58, .04, shoulder, .44, .245);
  } else if (mode === 'seat' || mode === 'chair') {
    const chair = mode === 'chair';
    const settle = chair ? 1 : gait.sit ?? 1;
    leg.solve(hip, chair ? .275 : .389 - .139 * settle, 0, hip, chair ? .111 : .05, .177 * settle);
    if(!chair && side===1 && gait.gesture?.reach){
      const target=gestureHand(gait.gesture,shoulder,.33,.148*settle,.675-.10*settle);
      arm.solve(shoulder,.675-.10*settle,0,target.x,target.y,target.z);
    }else if(!chair && side===1 && gait.gesture?.dining){
      const wrist=supperReach(gait.gesture);
      arm.solve(shoulder,.675-.10*settle,0,wrist.x/1.45,wrist.y/1.45,wrist.z/1.45);
    }else if(gait.home?.action==='computer'||gait.home?.action==='plant'){
      const wrist=deskReach(gait.home,side);
      arm.solve(shoulder,.675-.10*settle,0,wrist.x/1.45,wrist.y/1.45,wrist.z/1.45);
    }else arm.solve(shoulder, chair ? .535 : .675 - .10 * settle, 0, reading ? side * .138 : shoulder,
      reading ? .39 : .33, reading ? .21 : .148 * settle);
  } else {
    const hold = mode === 'umbrella' && side === 1;
    const grade = gait.grade ?? 0;
    const pitch = step.pitch*(1-(plant.stair??0));
    const sole = .047*Math.cos(pitch) + Math.sin(pitch)*(pitch<0 ? -.055 : .137);
    const y = sole*Math.sqrt(1+grade*grade) + step.lift + (plant.height??0);
    leg.solve(hip+(motion.shift??0), .389+motion.rise-.153*Math.abs(grade),
      -hip*motion.hipTurn, hip+plant.offset, y, plant.reach);
    if (!hold && side === 1 && (gait.gesture?.lift || gait.gesture?.reach)) {
      const target = gestureHand(gait.gesture, shoulder, .381 + motion.rise + Math.abs(step.swing) * .18,
        .038 + step.swing, .675);
      arm.solve(shoulder, .675 + motion.rise, -shoulder * motion.shoulderTurn, target.x, target.y, target.z);
    } else if (gait.home?.action==='collect'){
      arm.solve(shoulder,.675,0,side*.11,.48+.035*gait.home.gesture,.241);
    } else if (gait.home?.playing) {
      const reach = Math.cos((gait.home.elapsed-8)*Math.PI)*(gait.home.guest?-1:1);
      arm.solve(shoulder,.675,0,side*.13,.492+reach*.06,.231+reach*.073);
    } else arm.solve(shoulder, .675 + motion.rise, -shoulder * motion.shoulderTurn, hold ? .232 : shoulder,
      hold ? .506 : .381 + motion.rise + Math.abs(step.swing) * .18,
      hold ? .128 : .038 + step.swing);
  }
}
