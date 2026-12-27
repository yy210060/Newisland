import { relief, hasRelief } from './relief.js';

// Positive only inside the original planting boundary. Fade inwards over
// the outer quarter of a garden, or the first .15 units of rise on a slope.
const garden = (cx, cz, rx, rz) => (x, z) => {
  const radiusSquared = ((x - cx) / rx) ** 2 + ((z - cz) / rz) ** 2;
  return (1 - radiusSquared) / (1 - .75 ** 2);
};
const harbor = garden(-8, -15, 13, 11);
const rainGarden = garden(4, -.9, 3.7, 2.9);
const grove = garden(-4, -5.1, 3.5, 2.8);

function plantingDepth({id, biome}) {
  let patch = null;
  if (biome === 'okinawa') patch = harbor;
  else if (id === 'environment') patch = rainGarden;
  else if (id === 'indigenous') patch = grove;
  else if (biome === 'beach') patch = (x, z) => (z - .14) / .45;
  else if (biome === 'mountain' || biome === 'village') patch = () => 1;
  if (!hasRelief(id)) return patch;
  const ridge = (x, z) => (relief(id, x, z) - .006) / .15;
  return patch ? (x, z) => Math.max(patch(x, z), ridge(x, z)) : ridge;
}

// Keep binary layout decisions independent of texture filtering.
export function naturalSurfaceTest(island) {
  const depth = plantingDepth(island);
  return depth && ((x, z) => depth(x, z) > 0);
}

export function naturalCoverage(island) {
  const depth = plantingDepth(island);
  if (!depth) return null;
  return (x, z) => {
    const t = Math.max(0, Math.min(1, depth(x, z)));
    return t * t * (3 - 2 * t);
  };
}

export function usesNaturalSurface(island, x, z) {
  return naturalSurfaceTest(island)?.(x,z) ?? false;
}
