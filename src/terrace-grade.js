import { MathUtils } from 'three';
import { scooterReserve } from './scooter-reserve.js';

// Left, back and right are runs outward from each wall. Front is a setback
// inside the lot for the entrance apron. Corner pairs trim the bank along
// street bends by the given X and Z distances. A site's bank can override
// any of these dimensions.
const banks = {
  campus:            { left: 1.55, back: 1.52, right: 1.62, front: 1.65 },
  'justice-portico': { left: .81, back: .81, right: .80, front:1.35, rearLeft: [3.18, 2.14], rearRight: [.52, .55] },
  'villa-east':      { left: 1.12, back: 1.18, right: .81, front: 1.16, rearRight: [.22, .28] },
  school:            { left: .52, back: 1.16, right: 1.15, rearLeft: [1.10, .67] },
  hospital:          { left: 1.06, back: 1.05, right: 0 },
  garden:            { left: .80, back: 1.14, right: .86, rearRight: [.30, .24] }
};

// Signed distance from the trimmed corner. Smooth over the last part of
// the slope, including where the shoulder has to stop inside the plinth.
function trim(offsets) {
  if (!offsets) return () => 1;
  const [dx, dz] = offsets;
  const scale = 1 / Math.hypot(dx, dz);
  return (u, v) => MathUtils.smoothstep((u*dz + v*dx - dx*dz) * scale, 0, .65);
}

function bankGrade(id, terrace) {
  const {left, back, right, front, rearLeft, rearRight} = {
    left: .8, back: .9, right: .8, front: .85, ...banks[id], ...terrace.bank
  };
  const [x, z, w, d] = terrace.lot;
  const x0 = x - w/2, x1 = x + w/2, z0 = z - d/2, z1 = z + d/2;
  const apron = z + Math.max(.08, d/2 - front);
  const trimLeft = trim(rearLeft), trimRight = trim(rearRight);
  const reserve = scooterReserve(terrace.island);
  const crown = Math.max(0, terrace.rise - .06);
  // Round the shoulders in plan as well as in section. A quarter-metre
  // underlap avoids a hard crease along the plinth or a paper-thin skirt.
  const inset = .25;
  return (px, pz, native) => {
    if (native > crown) {
      const outside = Math.max(x0-px, px-x1, z0-pz, pz-z1);
      if (outside < .5) native = MathUtils.lerp(crown, native, MathUtils.smoothstep(outside, 0, .5));
    }
    if (px <= x0-left || px >= x1+right || pz <= z0-back || pz >= apron) return native;
    const dx = Math.max(0, (x0+inset-px)/(left+inset), (px-x1+inset)/(right+inset));
    const dz = Math.max(0, (z0+inset-pz)/(back+inset));
    const slope = 1 - MathUtils.smoothstep(Math.sqrt(dx*dx + dz*dz), 0, 1);
    let shoulder = slope * trimLeft(px-x0, pz-z0) * trimRight(x1-px, pz-z0);
    if (reserve) {
      // The mesh interpolates between half-unit samples. Stop the rise
      // before a triangle carrying it can enter a future scooter lane.
      const dx = Math.abs(px - reserve.local[0]) - reserve.size[0]/2;
      const dz = Math.abs(pz - reserve.local[1]) - reserve.size[1]/2;
      shoulder *= MathUtils.smoothstep(Math.max(dx, dz), .5, 1.05);
    }
    const entry = 1 - MathUtils.smoothstep(pz, z, apron);
    // Meet native relief without adding two elevations under the masonry.
    return native + Math.max(0, crown - native) * shoulder * entry;
  };
}

export function terraceGrades(terraces) {
  const byIsland = new Map();
  for (const [id, t] of Object.entries(terraces)) {
    if (!byIsland.has(t.island)) byIsland.set(t.island, []);
    byIsland.get(t.island).push(bankGrade(id, t));
  }
  return byIsland;
}
