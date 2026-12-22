import { relief, hasRelief } from './relief.js';
export function naturalSurfaceTest(island) {
  const original=originalSurfaceTest(island);
  return hasRelief(island.id)?(x,z)=>relief(island.id,x,z)>.006 || original?.(x,z):original;
}
function originalSurfaceTest(island) {
  if (island.biome === 'okinawa') return (x,z) => ((x + 8) / 13) ** 2 + ((z + 15) / 11) ** 2 < 1;
  if (island.id === 'environment') return (x,z) => ((x - 4) / 3.7) ** 2 + ((z + .9) / 2.9) ** 2 < 1;
  if (island.id === 'indigenous') return (x,z) => ((x + 4) / 3.5) ** 2 + ((z + 5.1) / 2.8) ** 2 < 1;
  if (island.biome === 'beach') return (x,z) => z > .14;
  return island.biome === 'mountain' || island.biome === 'village' ? () => true : null;
}

export function usesNaturalSurface(island, x, z) {
  return naturalSurfaceTest(island)?.(x,z) ?? false;
}
