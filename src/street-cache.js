// A missed, stale or slow cache is safe. streets.js always keeps the live generator.
const manifest = typeof __ATLAS_STREETS__ === 'undefined' ? null : __ATLAS_STREETS__;
const masks = new Map();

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
  for (const [id, [start, length]] of Object.entries(spec.index)) {
    result.set(id, data.subarray(start, start + length));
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

// Each texture takes ownership of its four channels before the canvas overlays are painted.
export function takeCoverage(id, side) {
  const data = masks.get(id);
  masks.delete(id);
  return data?.length === side * side * 4 ? data : null;
}
