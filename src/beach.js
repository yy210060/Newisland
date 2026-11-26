export const beachEntry = 1.05;
export const waterEntry = 5.35;
const slope = (1.65 + .42) / (waterEntry - beachEntry);

export function beachHeight(z) {
  return 1.65 - Math.max(0, z - beachEntry) * slope;
}

export function beachShore(z, x, scale) {
  const taper = Math.max(0, 1 - (x / (4.3 * scale)) ** 2);
  return z + z * taper * .64;
}
