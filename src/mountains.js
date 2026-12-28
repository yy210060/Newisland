import { MathUtils, Vector3 } from 'three';
import { reliefGridSize, reliefGrids } from './mountain-relief.js';
import { gradeForestBench } from './forest-alignment.js';

export const jiufenTerraces = [
  { x: 3.54, z: -6.86, w: 3.52, d: 2.1, height: 7.10, blend: .92 },
  { x: 5.78, z: -7.0, w: 2.28, d: 2.40, height: 7.55, blend: .88 }
];
export const wulingTerrace = { x: 1.89, z: 4.15, w: 5.8, d: 6.1, height: 8.25, blend: 1.65 };
export const alishanStation = { x: -.2, z: 12.65, w: 5.45, d: 3.8, height: 3.6, blend: 2.4 };
export const wulaiRiver = [[-1.2, -20], [-.91, -12], [-.3, -6], [-.55, 0], [-3.32, 6], [-8.0, 13], [-9.0, 17.5]];
export const wulaiLevel = z => 2.12 - .024 * z;
const scenicGrades = { qixing: jiufenTerraces, hehuan: [wulingTerrace], tashan: [alishanStation] };

function distanceToCourse(x, z, course) {
  let distance = Infinity;
  for (let i = 1; i < course.length; i++) {
    const [ax, az] = course[i - 1], [bx, bz] = course[i];
    const dx = bx - ax, dz = bz - az;
    const t = MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
    distance = Math.min(distance, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return distance;
}

function sampleRelief(grid, u, v) {
  const max = reliefGridSize - 1;
  const x = MathUtils.clamp((u + 1) / 2 * max, 0, max);
  const z = MathUtils.clamp((v + 1) / 2 * max, 0, max);
  const i = Math.min(max - 1, Math.floor(x)), j = Math.min(max - 1, Math.floor(z));
  const a = j * reliefGridSize + i, b = a + reliefGridSize;
  return MathUtils.lerp(MathUtils.lerp(grid[a], grid[a + 1], x - i),
    MathUtils.lerp(grid[b], grid[b + 1], x - i), z - j) / 255;
}

// Small folded ridges sit on top of the sampled relief. Keep the town,
// river walk, summit road and railway station on their surveyed grades.
// Each coordinate frame follows the main drainage direction of that flank.
function flankRelief(profile,x,z) {
  const smooth=MathUtils.smoothstep;
  let mask,u,v,scale;
  switch(profile) {
    case 'qixing':
      mask=Math.max(smooth(z,4,9),smooth(-z,18,24),smooth(Math.abs(x),16,21));
      u=.84*x+.29*z; v=z-.23*x; scale=.94;
      break;
    case 'shamao':
      mask=Math.max(smooth(x,10.5,14.4),smooth(-x,11,14),smooth(z,10,15),smooth(-z,6,14));
      u=.35*x+z; v=.91*x-.28*z; scale=.67;
      break;
    case 'hehuan':
      mask=Math.max(smooth(-x,5.4,10)*smooth(9-z,0,7),smooth(x,8.1,11)*smooth(z+9,0,8),smooth(-z,14,19));
      u=.70*x-.46*z; v=.4*x+z; scale=.54;
      break;
    case 'tashan':
      mask=smooth(8.6-z,0,6)*smooth(z+10,0,4);
      u=.12*x+.81*z; v=x-.14*z; scale=.78;
      break;
    default:return 0;
  }
  if(!mask)return 0;
  const sweep=u+.79*Math.sin(v*.43)+.42*Math.cos(.86*u+.63*v);
  const crease=.5+.5*Math.sin(1.31*sweep+.84*Math.cos(v*.26));
  return mask*scale*(.41*Math.cos(.67*v+.37*u)+.39-1.11*crease*crease);
}

export function mountainHeight(x, z, island, shoreRadius) {
  const u = x / island.radius, v = z / (island.along * island.radius);
  const edge = Math.hypot(x, z / island.along) / shoreRadius;
  const foothill = 1 - MathUtils.smoothstep(edge, .69, .915);
  const relief = sampleRelief(reliefGrids[island.profile], u, v);
  const shoulder = foothill * MathUtils.smoothstep(relief,.09,.45);
  let height = island.height + island.peak * relief * foothill;
  if (shoulder) height += shoulder * flankRelief(island.profile,x,z);
  if (island.profile === 'shamao') {
    const bed = 1 - MathUtils.smoothstep(distanceToCourse(x, z, wulaiRiver), .84, 3.2);
    height = MathUtils.lerp(height, wulaiLevel(z) - .24, bed * foothill);
  }
  if (island.profile === 'tashan') height = MathUtils.lerp(height, gradeForestBench(x, z, height), foothill);
  for (const terrace of scenicGrades[island.profile] ?? []) {
    const dx = Math.abs(x - terrace.x) - terrace.w / 2, dz = Math.abs(z - terrace.z) - terrace.d / 2;
    const distance = Math.hypot(Math.max(dx, 0), Math.max(dz, 0));
    const influence = 1 - MathUtils.smoothstep(distance, 0, terrace.blend);
    height = MathUtils.lerp(height, terrace.height, influence * foothill);
  }
  return height;
}

export function mountainRidges(island, heightAt) {
  const points = [];
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) {
    const x = island.radius * i / 5, z = island.radius * island.along * j / 5;
    const y = heightAt(x, z, island);
    if (y > island.height + 1) points.push(new Vector3(island.x + x, y, island.z + z));
  }
  return points;
}

export function sunriseDeck(ground,at){
  return Math.max(...[-1.7,1.2].flatMap(x=>[-12.51,-10.69].map(z=>ground(x,z))),at(-.3,-11.6))+.24;
}
