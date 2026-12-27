import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { mainMapIslands, dailyIslands, overseasIslands } from '../src/islands.js';
import { districtDesigns } from '../src/district-designs.js';
import { promenade } from '../src/promenade.js';
import { streetCoverage } from '../src/street-coverage.js';

export function streetPack() {
  const pieces = [], index = {};
  let length = 0;
  for (const island of [...mainMapIslands, ...dailyIslands, ...overseasIslands]) {
    if (island.biome !== 'village' && !districtDesigns[island.id]) continue;
    const bytes = streetCoverage(island, promenade(island));
    pieces.push(bytes);
    index[island.id] = [length, bytes.length];
    length += bytes.length;
  }
  const source = gzipSync(Buffer.concat(pieces), { level: 7 });
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
  const fileName = 'assets/streets-' + hash + '.bin';
  return { asset: { type: 'asset', fileName, source }, manifest: { url: '/' + fileName, length, index } };
}
