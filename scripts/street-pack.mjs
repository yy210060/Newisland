import { createHash } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { mainMapIslands, dailyIslands, overseasIslands } from '../src/islands.js';
import { districtDesigns } from '../src/district-designs.js';
import { promenade } from '../src/promenade.js';
import { streetCoverage } from '../src/street-coverage.js';

// A solid strip has one run for all four channels. Keep the run counts
// and each colour plane together so gzip can also exploit adjacent edges.
function packRuns(bytes) {
  const pixels = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
  const starts = new Uint32Array(pixels.length + 1);
  let runs = 0;
  for (let i = 0; i < pixels.length;) {
    const start = i++;
    starts[runs++] = start;
    while (i - start < 255 && pixels[i] === pixels[start]) i++;
  }
  starts[runs] = pixels.length;
  const packed = Buffer.allocUnsafe(runs * 5);
  for (let i = 0; i < runs; ++i) {
    packed[i] = starts[i + 1] - starts[i];
    for (let channel = 0; channel < 4; ++channel)
      packed[(channel + 1) * runs + i] = bytes[4 * starts[i] + channel];
  }
  return packed;
}

export function streetPack() {
  const pieces = [], index = {};
  let length = 0;
  for (const island of [...mainMapIslands, ...dailyIslands, ...overseasIslands]) {
    if (island.biome !== 'village' && !districtDesigns[island.id]) continue;
    const bytes = streetCoverage(island, promenade(island));
    const packed = packRuns(bytes);
    pieces.push(packed);
    index[island.id] = [length, packed.length, bytes.length];
    length += packed.length;
  }
  const source = gzipSync(Buffer.concat(pieces), { level: 9 });
  const hash = createHash('sha256').update(source).digest('hex').slice(0, 16);
  const fileName = 'assets/streets-' + hash + '.bin';
  return { asset: { type: 'asset', fileName, source }, manifest: { codec: 'rgba-runs-v1', url: '/' + fileName, length, index } };
}
