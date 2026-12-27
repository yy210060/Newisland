import { bridgeHeads } from './scooter-bridge.js';
import { naturalCoverage } from './city-surfaces.js';
import { paintFootways } from './path-junctions.js';

export const coverageSize = island => island.radius > 20 ? 768 : 512;
export const coverageExtent = island => 1.34 * island.radius * Math.max(1, island.along);

// The build and the offline fallback must use exactly the same sampling grid.
export function streetCoverage(island, plan) {
  const side = coverageSize(island), extent = coverageExtent(island);
  const coverage = new Uint8Array(side * side * 4);
  const natural = island.biome !== 'village' && naturalCoverage(island);
  if (natural) for (let row = 0; row < side; row++) for (let col = 0; col < side; col++) {
    const x = ((col + .5) / side * 2 - 1) * extent;
    const z = ((row + .5) / side * 2 - 1) * extent;
    coverage[(row * side + col) * 4] = Math.round(255 * natural(x, z));
  }

  if (island.biome !== 'beach') {
    const walks = plan.walks.slice();
    const head = bridgeHeads.find(h => h.island.id === island.id);
    if (head) {
      const z = head.z - island.z;
      walks.push({lines: [[[head.end - .05,z],[head.walk,z]]], width: 1.74});
    }
    paintFootways(coverage, side, extent, walks, island.biome === 'village' ? .19 : .16);
  }
  return coverage;
}
