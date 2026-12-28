import { MathUtils } from 'three';

export const wheelchairModel = 'atlas-wheelchair';

const sides = ['left', 'right'];
const wheelNames = ['rear_left', 'rear_right', 'caster_left', 'caster_right'];
const fullTurn = Math.PI * 2;

export function mountWheelchair(rig, template) {
  if (!template) return false;
  const model = template.clone(true);
  const seat = model.getObjectByName('seat_contact')?.position;
  const feet = sides.map(side => model.getObjectByName('foot_' + side)?.position);
  const arms = sides.map(side => model.getObjectByName('arm_' + side)?.position);
  const wheels = wheelNames.map(name => model.getObjectByName('spin_' + name));
  if (!seat || feet.some(foot => !foot) || arms.some(arm => !arm) ||
    wheels.some(wheel => !wheel || wheel.position.y <= 0)) return false;
  model.name = 'resident-wheelchair';
  model.visible = false;
  rig.model.add(model);
  rig.chair = { model, seat, feet, arms, wheels };
  return true;
}

export function rollWheelchair(gait, distance, rise, traveling) {
  // Freeze wheel travel in lifts, on vehicles and across schedule jumps.
  if (!traveling || distance >= 2.4 || Math.abs(rise) > .34) {
    gait.chairPitch = 0;
    return;
  }
  if (distance <= .00012) {
    if (Math.abs(rise) > .00012) gait.chairPitch = 0;
    return;
  }
  gait.chairDistance = (gait.chairDistance ?? 0) + Math.hypot(distance, rise);
  const grade = MathUtils.clamp(Math.atan2(rise, distance), -.27, .27);
  gait.chairPitch = MathUtils.lerp(gait.chairPitch ?? 0, grade, Math.min(1, .18 + distance * 5));
}

export function poseCozyWheelchair(rig, scale, gait, umbrella = false) {
  const { chair, hips, chest, head } = rig;
  const inverse = 1 / scale;
  chair.model.visible = true;
  chair.model.position.y = rig.ground;
  chair.model.scale.setScalar(inverse);
  for (const wheel of chair.wheels) {
    wheel.rotation.x = ((gait.chairDistance ?? 0) / wheel.position.y) % fullTurn;
  }
  // The hip joint is just above the cushion. Boot and wrist joints are
  // offset from the actual surfaces by the thickness of the Cozy meshes.
  hips.position.set(0, rig.ground + (chair.seat.y + .032) * inverse, chair.seat.z * inverse);
  chest.rotation.set(.015, 0, 0);
  head.rotation.x = .012 + (gait.gesture?.nod ?? 0);
  for (const [index, leg] of rig.legs.entries()) {
    const foot = chair.feet[index], arm = chair.arms[index];
    leg.solve(foot.x * inverse, rig.ground + (foot.y + .065) * inverse, (foot.z - .038) * inverse, 0);
    const holdUmbrella = umbrella && index === 0;
    rig.arms[index].solve((holdUmbrella ? .202 : arm.x) * inverse,
      rig.ground + (holdUmbrella ? .724 : arm.y + .022) * inverse,
      (holdUmbrella ? .220 : arm.z - .023) * inverse);
  }
}
