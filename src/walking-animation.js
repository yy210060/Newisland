export const walkingRate = .85;
export const standingScale = 1.45;
export const petScale = { cat: 1.52, dog: 1.45 };
export const petStride = { cat: .30, dog: .35 };
const cycle = 2 * Math.PI;

export function advanceGait(gait, point, next, stride, maxStep = 2.4) {
  const dx = next.x - point.x, dz = next.z - point.z;
  const distance = Math.hypot(dx, dz);
  const moving = distance > .00012 && distance < maxStep;
  if (moving) {
    gait.phase = (gait.phase + distance * cycle / stride) % cycle;
    const direction = Math.atan2(dx, dz);
    const turn = Math.atan2(Math.sin(direction - gait.angle), Math.cos(direction - gait.angle));
    gait.angle += turn * Math.min(1, .13 + distance * 3);
  }
  gait.motion += ((moving ? 1 : 0) - gait.motion) * .32;
}

export function quadrupedStep(phase, leg, kind, motion = 1) {
  const timing = kind === 'cat' ? [0, .5, .22, .72] : [0, .5, .26, .76];
  const offset = phase / cycle + timing[leg];
  const progress = offset - Math.floor(offset);
  const support = kind === 'cat' ? .63 : .65;
  const grounded = progress < support;
  const t = grounded ? progress / support : (progress - support) / (1 - support);
  const step = grounded ? .5 - t : t * t * (3 - 2 * t) - .5;
  return {
    swing: step * petStride[kind] * support * motion,
    lift: (grounded ? 0 : Math.sin(t * Math.PI)) * (kind === 'cat' ? .040 : .049) * motion
  };
}
