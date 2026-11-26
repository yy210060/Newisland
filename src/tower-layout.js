const podiumTop = 4.6;
export const towerStretch = 1.25;
export const towerElevation = y => podiumTop + (y - podiumTop) * towerStretch;
export const towerTop = towerElevation(18.725);
export const towerShaftBottom = towerElevation(4.425);

export function towerCenter(x, z, depth) {
  return [x + .55, z - depth * .25];
}

export function towerTier(index) {
  return { y: 7.36 + index * 1.13, taper: 1 - index * .05 };
}

export function towerFacadeDepth(y, depth) {
  const baseY = podiumTop + (y - podiumTop) / towerStretch;
  const tier = Math.max(0, Math.min(7, Math.floor((baseY - 7.235) / 1.13)));
  const { y: level, taper } = towerTier(tier);
  const step = Math.max(0, Math.min(3, (baseY - level) / .25));
  return depth * .32 * taper * (.81 + step * .058);
}
