import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
});
const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const result = [];

try {
  for (const [device, viewport] of [['desktop', { width: 1440, height: 960 }], ['mobile', { width: 390, height: 844 }]]) {
    for (const [version, url, ready] of [
      ['reference', 'https://human-rights-island.pages.dev', '#world3d canvas'],
      ['atlas', base, '#viewport canvas']
    ]) {
      const context = await browser.newContext({ viewport, reducedMotion: 'no-preference', isMobile: device === 'mobile', hasTouch: device === 'mobile', deviceScaleFactor: 1 });
      await context.route('**/api/**', route => route.abort());
      await context.route('https://api.open-meteo.com/**', route => route.abort());
      const page = await context.newPage();
      try {
        const before = performance.now();
        await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 18_000 });
        await page.locator(ready).waitFor({ timeout: 18_000 });
        const readyMs = Math.round(performance.now() - before);
        const raf = await page.evaluate(() => new Promise(resolve => {
          const values = [];
          const start = performance.now();
          let last;
          const timeout = setTimeout(() => resolve({ frameCount: values.length, ms: null }), 5000);
          function frame(timestamp) {
            if (last !== undefined) values.push(timestamp - last);
            last = timestamp;
            if (values.length >= 18 || performance.now() - start > 4500) {
              clearTimeout(timeout);
              const ordered = [...values].sort((a, b) => a - b);
              resolve({ frameCount: values.length, ms: ordered[Math.floor(values.length / 2)] ?? null });
              return;
            }
            requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }));
        result.push({ device, version, readyMs, ...raf });
      } catch (error) { result.push({ device, version, error: error.message.split('\n')[0] }); }
      finally { await context.close(); }
    }
  }
} finally { await browser.close(); }
await writeFile('artifacts/performance.json', JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify(result));
