export const campusFootprint = [0, -1, 11.8, 5.9];
const [x, z, , depth] = campusFootprint;
const sill = z + depth / 2 + .34;
export const campusEntrance = {
  door: [x, 1.81, sill],
  approach: [x, 1.65, sill + 2.04],
  width: 2.78
};

// Front colonnade sits back from the school lot boundary. Both the building
// and the tiled entry use this footprint, independent of the commute graph.
export function schoolShell({local:[x,z],size:[width,depth]}) {
  return [x, z - .65, width, depth * .62];
}
