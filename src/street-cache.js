// A missed, stale or slow cache is safe. streets.js always keeps the live generator.
const manifest = typeof __ATLAS_STREETS__ === 'undefined' ? null : __ATLAS_STREETS__;
const masks = new Map();

const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;

// Expand straight into the texture's final buffer. Skip transparent runs:
// fresh typed arrays are already zeroed, including untouched pages.
function expandRuns(bytes, length) {
  const runs = bytes.length / 5;
  if (!Number.isInteger(runs) || !Number.isSafeInteger(length) || length % 4 ||
      length < runs * 4 || length > runs * 255 * 4) throw new Error('Invalid street surface size');
  const result = new Uint8Array(length);
  const pixels = new Uint32Array(result.buffer);
  let offset = 0;
  for (let i = 0; i < runs; i++) {
    const count = bytes[i], end = offset + count;
    if (!count || end > pixels.length) throw new Error('Invalid street surface run');
    const r = bytes[i + runs], g = bytes[i + 2 * runs], b = bytes[i + 3 * runs], a = bytes[i + 4 * runs];
    const color = littleEndian ? r | g << 8 | b << 16 | a << 24 : r << 24 | g << 16 | b << 8 | a;
    if (color) for (let j = offset; j < end; j++) pixels[j] = color;
    offset = end;
  }
  if (offset !== pixels.length) throw new Error('Incomplete street surface runs');
  return result;
}

export async function readCoverage(response, spec) {
  if (!response.ok || !response.body) throw new Error('Street surface unavailable');
  const reader = response.body.pipeThrough(new DecompressionStream('gzip')).getReader();
  const data = new Uint8Array(spec.length);
  let offset = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      data.set(value, offset);
      offset += value.length;
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  if (offset !== data.length) throw new Error('Incomplete street surface');
  const result = new Map();
  if (spec.codec && spec.codec !== 'rgba-runs-v1') throw new Error('Unknown street surface codec');
  for (const [id, [start, length, output]] of Object.entries(spec.index)) {
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(length) || start < 0 || length <= 0 ||
        start + length > offset || (!spec.codec && length % 4)) throw new Error('Invalid street surface range');
    const bytes = data.subarray(start, start + length);
    result.set(id, spec.codec ? expandRuns(bytes, output) : bytes);
  }
  return result;
}

export async function preloadStreets() {
  if (!manifest || typeof DecompressionStream === 'undefined' || navigator.connection?.saveData) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1600);
  try {
    const response = await fetch(manifest.url, { signal: controller.signal });
    for (const [id, data] of await readCoverage(response, manifest)) masks.set(id, data);
  } catch {
    // Browsers without a decoder and hosts with incomplete deployments still render paths.
  } finally {
    clearTimeout(timer);
  }
}

export function takeCoverage(id, side) {
  const data = masks.get(id);
  masks.delete(id);
  if (data?.length !== side * side * 4) return null;
  return data;
}
