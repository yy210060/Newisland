// Y-up, +Z forward. The lengths are in the same unscaled units as the avatar.
const support = .61;
const rise = (.5 - Math.sqrt(.25 - .09 ** 2)) * 2;
const blend = (a, b, t) => a + (b - a) * t;
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const unit = value => ((value % 1) + 1) % 1;

export function humanStep(phase, side, motion, stride) {
  const p = unit(phase / (Math.PI * 2) + (side === 1 ? .5 : 0));
  const stance = p < support;
  const t = stance ? p / support : (p - support) / (1 - support);
  const reach = (stance ? .5 - t : t * t * (3 - 2 * t) - .5) * stride * support * motion;
  const lift = stance ? 0 : Math.sin(t * Math.PI) ** 1.35 * .095 * motion;
  const pitch = (stance ? blend(-.21, 0, clamp(t / .22, 0, 1)) +
    .35 * clamp((t - .66) / .34, 0, 1) : blend(.35, -.21, t)) * motion;
  return { stance, reach, lift, pitch, swing: -Math.cos(p * Math.PI * 2) * .11 * motion };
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

export function bodyStep(phase, motion) {
  return { rise: (1 - Math.cos(phase * 2)) * rise * .54 * motion,
    hipTurn: Math.sin(phase) * .067 * motion,
    shoulderTurn: -Math.sin(phase) * .084 * motion };
}
