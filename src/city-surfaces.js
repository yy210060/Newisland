export function usesNaturalSurface(island, x, z) {
  if (island.biome === 'okinawa') return ((x + 8) / 13) ** 2 + ((z + 15) / 11) ** 2 < 1;
  if (island.id === 'environment') return ((x - 4) / 3.7) ** 2 + ((z + .9) / 2.9) ** 2 < 1;
  if (island.id === 'indigenous') return ((x + 4) / 3.5) ** 2 + ((z + 5.1) / 2.8) ** 2 < 1;
  if (island.biome === 'beach') return z > .14;
  return island.biome === 'mountain' || island.biome === 'village';
}
