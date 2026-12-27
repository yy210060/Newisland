export const campusFootprint = [0, -1, 11.8, 5.9];
const [x, z, , depth] = campusFootprint;
const sill = z + depth / 2 + .34;
export const campusEntrance = {
  door: [x, 1.81, sill],
  approach: [x, 1.65, sill + 2.04],
  width: 2.78
};

// Keep the school facade and its picking volume behind the raised entry.
export function schoolShell({local:[x,z],size:[width,depth]}) {
  return [x+.13, z - .70, width-.34, depth * .51];
}
