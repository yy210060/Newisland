import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';

// The hillside railway bench is stepped around the DEM relief; heights are the level of the cutting.
export const forestAlignment = new CatmullRomCurve3([
  [-9.5, 3.4, 13.3], [-13.25, 3.15, 6], [-12.5, 4.35, -3.5], [-10, 6.35, -11],
  [-6.2, 7.8, -17], [1.6, 7.85, -18.6], [8.4, 6.95, -16], [10.6, 6.75, -9],
  [12.1, 7.45, -1.6], [11.8, 8.2, 6], [9, 7.45, 12.9], [3.25, 5.15, 15.25], [-3.25, 3.89, 15.35]
].map(([x, y, z]) => new Vector3(x, y, z)), true);
const samples = forestAlignment.getSpacedPoints(185);

export function gradeForestBench(x, z, elevation) {
  let best = 3.45 ** 2, height = elevation;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i];
    const px = x - a.x, pz = z - a.z;
    if (Math.abs(px) > 4.05 || Math.abs(pz) > 4.05) continue;
    const dx = b.x - a.x, dz = b.z - a.z;
    const fraction = MathUtils.clamp((px * dx + pz * dz) / (dx * dx + dz * dz), 0, 1);
    const distance = (px - dx * fraction) ** 2 + (pz - dz * fraction) ** 2;
    if (distance >= best) continue;
    best = distance;
    height = MathUtils.lerp(a.y, b.y, fraction);
  }
  return MathUtils.lerp(height, elevation, MathUtils.smoothstep(Math.sqrt(best), 1.04, 3.45));
}
