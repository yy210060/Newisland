// Y-up, +Z forward. The lengths are in the same unscaled units as the avatar.
const support = .61;
// Centre double support between heel contact and the opposite toe-off.
const transfer = (support - .5) * Math.PI;
const ease = t => t * t * (3 - 2 * t);
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const unit = value => ((value % 1) + 1) % 1;

export function humanStep(phase, side, motion, stride, out = {}) {
  const p = unit(phase / (Math.PI * 2) + (side === 1 ? .5 : 0));
  const stance = p < support;
  const t = stance ? p / support : (p - support) / (1 - support);
  out.stance = stance;
  out.reach = (stance ? .5 - t : ease(t) - .5) * stride * support * motion;
  out.lift = stance ? 0 : Math.sin(t * Math.PI) ** 1.35 * .095 * motion;
  // Ease from the heel onto the whole sole, then unroll onto the forefoot.
  out.pitch = (stance ? -.21 * ease(clamp(1 - t / .22, 0, 1)) +
    .35 * ease(clamp((t - .66) / .34, 0, 1)) : .35 - .56 * ease(t)) * motion;
  out.swing = -Math.cos(p * Math.PI * 2 - transfer - .10) * .106 * motion;
  return out;
}

// The height of a planted foot already includes the incline, supplied by
// the path sampler. Rotate about the heel/toe contact, not the ankle centre.
// Coordinates returned here are relative to the rig in its rest pose.
export function bootStep(step, plant, grade, scale, sole, heel, toe, out) {
  const stair = plant?.stair ?? 0;
  const roll = step.pitch * (1-stair);
  const pivot = roll < 0 ? -heel : toe;
  const slope = grade * (1-stair);
  const height = plant?.height ?? step.reach*slope;
  const sin = Math.sin(roll), cos = Math.cos(roll);
  const shift = sole*sin + pivot*(1-cos);
  const normal = Math.sqrt(1+slope*slope);
  out.pitch = roll - Math.atan(slope);
  out.z = (plant?.reach ?? step.reach)/scale + shift;
  out.y = (height + step.lift*(.68 + .32*stair))/scale + shift*slope +
    normal*(sole*cos+pivot*sin)-sole;
  out.x = (plant?.offset ?? 0)/scale;
  return out;
}

export function humanLeg(reach, lift, bodyRise, footY = .05) {
  const upper = .184, lower = .186;
  const drop = .389 + bodyRise - footY - lift;
  const distance = clamp(Math.hypot(drop, reach), .12, upper + lower - .002);
  const tilt = Math.atan2(reach, drop);
  const offset = Math.acos(clamp((upper ** 2 + distance ** 2 - lower ** 2) / (2 * upper * distance), -1, 1));
  return { kneeY: .389 + bodyRise - upper * Math.cos(tilt + offset),
    kneeZ: upper * Math.sin(tilt + offset) };
}

export function bodyStep(phase, motion, grade = 0) {
  const weight = Math.sin(phase-transfer), lead = Math.cos(phase-transfer);
  return {
    rise: .017 * weight * weight * motion,
    hipTurn: lead * .090 * motion,
    shoulderTurn: -Math.cos(phase-transfer-.08) * .102 * motion,
    shift: -.011 * weight * motion,
    roll: -.033 * weight * motion,
    lean: (.032 + .22 * grade) * motion
  };
}
