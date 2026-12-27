import test from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { mainMapIslands, dailyIslands, overseasIslands } from '../src/islands.js';
import { promenade } from '../src/promenade.js';
import { streetCoverage, coverageSize } from '../src/street-coverage.js';
import { readCoverage } from '../src/street-cache.js';

test('packed masks give each district its own editable RGBA pixels', async () => {
  const index = {}, source = [];
  let length = 0;
  for (const island of [mainMapIslands[0], dailyIslands[0], overseasIslands.at(-1)]) {
    const bytes = streetCoverage(island, promenade(island));
    assert.equal(bytes.length, 4 * coverageSize(island) ** 2);
    index[island.id] = [length, bytes.length];
    source.push(bytes);
    length += bytes.length;
  }
  const compressed = gzipSync(Buffer.concat(source));
  const masks = await readCoverage(new Response(compressed), { length, index });
  for (const [i, mask] of [...masks.values()].entries()) assert.deepEqual(mask, source[i]);
  const first = masks.values().next().value;
  first[2] ^= 255;
  assert.deepEqual([...masks.values()][1], source[1]);
});

test('a missing or truncated response cannot be applied to the road shader', async () => {
  const spec = { index: { test: [0, 4] }, length: 4 };
  for (const response of [new Response('', { status: 404 }), new Response('html'),
    new Response(gzipSync(Buffer.of(1,2,3))), new Response(gzipSync(Buffer.of(1,2,3,4,5)))]) {
    await assert.rejects(readCoverage(response, spec));
  }
});

test('planar build pack preserves every byte for both sizes of urban paving', async()=>{
  const {streetPack}=await import('../scripts/street-pack.mjs');
  const {interleave}=await import('../src/street-cache.js');
  const {asset,manifest}=streetPack();
  assert.equal(manifest.planar,true);
  const actual=await readCoverage(new Response(asset.source),manifest);
  const islands=[...mainMapIslands,...dailyIslands,...overseasIslands];
  for(const [id,bytes] of actual) {
    const island=islands.find(i=>i.id===id);
    assert.deepEqual(interleave(bytes),streetCoverage(island,promenade(island)));
  }
});
