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
    // Group adjacent samples of the same mask before compression. A street
    // pixel has four unrelated channels, and their flat runs compress well.
    const samples = bytes.length / 4;
    const packed = Buffer.allocUnsafe(bytes.length);
    for (let channel=0; channel<4; channel++) {
      const start = channel*samples;
      for(let i=0; i<samples; i++) packed[start+i] = bytes[4*i+channel];
    }
    pieces.push(packed);
    index[island.id] = [length, bytes.length];
    length += bytes.length;
  }
  const source = gzipSync(Buffer.concat(pieces), { level: 9 });
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
  const fileName = 'assets/streets-' + hash + '.bin';
  return { asset: { type: 'asset', fileName, source }, manifest: { planar: true, url: '/' + fileName, length, index } };
}
