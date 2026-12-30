import { terraces } from './terraces.js';

export const campusFootprint = [0, -1, 11.8, 5.9];
const [x, z, , depth] = campusFootprint;
const sill = z + depth / 2 + .34;
export const campusEntrance = {
  door: [x, 1.81, sill],
  approach: [x, 1.65, terraces.campus.bottom],
  width: 2.78
};

// At street level only the feet occupy space. The ramp and stairs share the arch.
export const gateZ = terraces.campus.bottom + .10;
export const gatePiers = [-3.08, 3.08].map(x => ({ local:[x,gateZ], size:[.40,.40] }));

// Keep the school facade and its picking volume behind the raised entry.
export function schoolShell({local:[x,z],size:[width,depth]}) {
  return [x+.13, z - .70, width-.34, depth * .51];
}
