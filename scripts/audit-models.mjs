import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { chromium } from 'playwright';

const out = 'artifacts/model-review';
await mkdir(out, { recursive: true });
const files = (await readdir('public/art')).filter(file => file.endsWith('.glb')).sort();
const inventory = [];
for (const file of files) {
  const bytes = await readFile('public/art/' + file);
  if (bytes.toString('ascii', 0, 4) !== 'glTF' || bytes.readUInt32LE(4) !== 2 || bytes.readUInt32LE(8) !== bytes.length)
    throw new Error('Invalid GLB header: ' + file);
  const doc = JSON.parse(bytes.subarray(20, 20 + bytes.readUInt32LE(12)));
  const primitives = doc.meshes.flatMap(mesh => mesh.primitives);
  // Source mesh counts only. The runtime selects wardrobe pieces and instantiates some meshes repeatedly.
  const triangles = primitives.reduce((sum, primitive) => {
    const n = doc.accessors[primitive.indices ?? primitive.attributes.POSITION].count;
    const mode = primitive.mode ?? 4;
    return sum + (mode === 4 ? n / 3 : mode === 5 || mode === 6 ? Math.max(0, n - 2) : 0);
  }, 0);
  inventory.push({ file, bytes: bytes.length, triangles, primitives: primitives.length,
    materials: doc.materials?.length ?? 0, images: doc.images?.length ?? 0, skins: doc.skins?.length ?? 0,
    animations: doc.animations?.map(a => a.name).join(' / ') ?? '' });
}
inventory.sort((a, b) => b.bytes - a.bytes);
console.table(inventory);
await writeFile(out + '/models.json', JSON.stringify(inventory, null, 2) + '\n');
if (process.argv.includes('--inventory-only')) process.exit(0);

// Run the actual game loaders and character rigs in isolation, without a live server or API.
const bundle = await build({ entryPoints: ['scripts/model-stage.js'], write: false, bundle: true, format: 'iife' });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 1360, height: 900 }, deviceScaleFactor: 1 });
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    if (url.pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><html lang="zh-TW"><meta charset="utf-8"><body></body></html>' });
    const file = url.pathname.slice('/art/'.length);
    if (files.includes(file)) return route.fulfill({ path: 'public/art/' + file, contentType: 'model/gltf-binary' });
    return route.abort();
  });
  await page.goto('http://localhost/');
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  await page.evaluate(() => window.renderModels());
  await page.screenshot({ path: out + '/day-night.png', fullPage: true });
} finally { await browser.close(); }
