import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import { residents } from '../src/citizens.js';
import { islands } from '../src/islands.js';
import { residentPhase } from '../src/life-data.js';

const assets = resolve(process.env.ATLAS_QA_DIST ?? 'dist');
const output = resolve(process.env.ATLAS_QA_ARTIFACTS ?? 'artifacts/v15');
const base = 'http://atlas.test';
const now = Date.parse('2026-11-25T04:30:00Z');
const devices = process.argv.slice(2).filter(argument => !argument.startsWith('--'));
const hudOnly = process.argv.includes('--hud-only');
const seascape = process.argv.includes('--seascape');
const landmarksOnly = process.argv.includes('--landmarks');
const climberOnly = process.argv.includes('--climber');
const profiles = [
  ['desktop', 1440, 960], ['mobile', 390, 844], ['small', 320, 568], ['large', 430, 932], ['landscape', 844, 390]
].filter(([name]) => !devices.length || devices.includes(name));
await mkdir(output, { recursive: true });

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  for (const [device, width, height] of profiles) {
    const mobile = device !== 'desktop';
    const page = await browser.newPage({
      viewport: { width, height }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'reduce'
    });
    if (seascape || climberOnly) await page.addInitScript(() => {
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, options) {
        return getContext.call(this, type, type === 'webgl2' ? { ...options, preserveDrawingBuffer: true } : options);
      };
    });
    const errors = [], textures = new Set(), closeModels = new Set();
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', line => {
      if (line.type() === 'error' && /THREE|WebGL|shader/i.test(line.text())) errors.push(line.text());
    });
    page.on('response', response => {
      if (response.ok() && response.url().includes('/terrain/')) textures.add(response.url());
      if (response.ok() && response.url().includes('/art/')) closeModels.add(new URL(response.url()).pathname);
    });
    const fixtures = {
      '/api/weather': { cloud: 28, isDay: true, temp: 24, code: 2, rain: 0, wind: 7, windDirection: 242,
        sunrise: '2026-11-25T06:18', sunset: '2026-11-25T17:08', fetchedAt: now },
      '/api/life': { now, epoch: now, states: residents.map((item, i) => residentPhase(item, i, now, now)), entries: [] },
      '/api/promo': { items: [], canSignIn: false, canManage: false },
      '/api/animals': { records: [] }, '/api/residents': { records: [] }, '/api/plaza': { entries: [] }
    };
    await page.clock.setFixedTime(now);
    await page.route(base + '/**', async route => {
      const url = new URL(route.request().url());
      if (url.pathname in fixtures) return route.fulfill({ json: fixtures[url.pathname] });
      const path = resolve(assets, url.pathname === '/' ? 'index.html' : '.' + decodeURIComponent(url.pathname));
      if (path.startsWith(assets + sep)) return route.fulfill({ path });
      return route.abort();
    });
    const button = name => page.getByRole('button', { name, exact: true });
    const map = page.locator('#map');
    const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const settle = async () => { await page.waitForTimeout(220); await frame(); };
    const islandNames = map.locator('.map-labels .island-pin[data-island-id]:visible');
    const readIslandNames = async () => {
      const pins = await islandNames.evaluateAll(nodes => nodes.map(node => ({
        name: node.getAttribute('aria-label'), text: node.textContent,
        box: node.getBoundingClientRect().toJSON(),
        map: node.closest('.viewport').getBoundingClientRect().toJSON()
      })));
      assert.deepEqual(pins.map(pin => pin.name).sort(), islands.map(island => island.name).sort());
      for (const [i, { text, box, map }] of pins.entries()) {
        assert.ok(text.length >= 2, `overview needs a readable name, found ${text}`);
        assert.ok(box.left >= map.left && box.top >= map.top && box.right <= map.right && box.bottom <= map.bottom, text);
        const collision = pins.slice(i + 1).find(({ box: other }) =>
          Math.min(box.right, other.right) - Math.max(box.left, other.left) > .5 &&
          Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top) > .5);
        assert.ok(!collision, `overlap between ${text} and ${collision?.text}: ${JSON.stringify([box, collision?.box])}`);
      }
    };
    const checkIslandNames = async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          await readIslandNames();
          return;
        } catch (error) {
          if (attempt === 12) throw error;
          await page.waitForTimeout(100);
          await frame();
        }
      }
    };
    const checkLeaders = () => map.evaluate(node => {
      const limit = node.querySelector('.viewport').clientWidth < 480 ? 18 : 24;
      return Array.from(node.querySelectorAll('.island-pin[data-island-id]')).every(pin =>
        (Number.parseFloat(pin.style.getPropertyValue('--leader-length')) || 0) <= limit + .01);
    });
    const labels = () => map.evaluate(node => ({
      pins: Array.from(node.querySelectorAll('.island-pin[data-island-id]'), button => ({
        id: button.dataset.islandId, name: button.textContent, offset: [button.style.left, button.style.top]
      })),
      canvas: node.querySelector('canvas').getBoundingClientRect().height
    }));
    const shot = async name => {
      await map.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      await frame();
      await map.screenshot({ path: resolve(output, `${name}-${device}.png`), timeout: 35_000 });
    };
    const modal = async name => {
      await button('島民與設施').click();
      await button('公共設施').click();
      await page.locator('#directory-list [data-community=place]').filter({ hasText: name }).click();
    };
    const visit = async name => {
      await modal(name);
      await button('去現場看看').click();
      await map.scrollIntoViewIfNeeded();
    };
    await page.goto(base);
    await page.locator('#viewport canvas').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await settle();
    assert.equal(textures.size, 8);
    assert.equal(closeModels.size, 0, 'overview defers high-detail model requests');
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await checkIslandNames();
    assert.ok(await checkLeaders(), 'overview leaders stay short');
    if (landmarksOnly || climberOnly) {
      await visit('台北 101 商場');
      await settle();
      await shot('taipei-101');
      if (climberOnly) {
        const climberHeight = () => map.locator('canvas').evaluate(source => {
          const copy = document.createElement('canvas');
          const x = Math.round(source.width * .48), y = Math.round(source.height * .31);
          copy.width = Math.round(source.width * .08);
          copy.height = Math.round(source.height * .25);
          const context = copy.getContext('2d', { willReadFrequently: true });
          context.drawImage(source, x, y, copy.width, copy.height, 0, 0, copy.width, copy.height);
          const { data } = context.getImageData(0, 0, copy.width, copy.height);
          let red = 0, rowSum = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i] > 100 && data[i] > data[i + 1] * 1.65 && data[i] - data[i + 2] > 52) {
              red++;
              rowSum += Math.floor(i / 4 / copy.width);
            }
          }
          return red >= 5 ? (y + rowSum / red) / source.height : null;
        });
        const still = await climberHeight();
        assert.ok(still !== null, 'reduced-motion view shows the red-shirted climber');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await frame();
        const start = await climberHeight();
        assert.ok(start !== null, 'climber is visible when animation starts');
        let moved = false;
        for (let i = 0; i < 8 && !moved; i++) {
          await page.waitForTimeout(550);
          const now = await climberHeight();
          moved = now !== null && now < start - .004;
        }
        assert.ok(moved, 'climber ascends in the running game');
        assert.deepEqual(errors, []);
        console.log(`${device}: static pose and animated ascent verified on the canvas`);
        await page.close();
        continue;
      }
      await button('切換日夜').click();
      await shot('taipei-101-night');
      await button('切換日夜').click();
      await modal('台北 101 商場');
      await button('觀看室內').click();
      await shot('taipei-101-interior');
      await button('群島全景').click();
      await button('沿線列車').click();
      await page.getByText(/台北捷運 Matra VAL 256/).waitFor();
      await page.getByText('沿線停靠站', { exact: true }).click();
      assert.equal(await page.locator('#dialog ol li').count(), 9);
      await button('跟隨小火車').click();
      await shot('coastal-train');
      await button('沿線列車').click();
      await button('看看穿山隧道').click();
      await shot('coastal-tunnel');
      assert.deepEqual(errors, []);
      console.log(`${device}: Taipei 101 exterior, night and cutaway, Matra VAL 256 panel, follow camera and tunnel passed`);
      await page.close();
      continue;
    }
    if (seascape) {
      const canvas = map.locator('canvas');
      await map.evaluate(node => node.scrollIntoView({ block: 'center', behavior: 'instant' }));
      async function waterEdge(label, angle, save) {
        await frame();
        const pixel = await canvas.evaluate((source, capture) => {
          const copy = document.createElement('canvas');
          copy.width = source.width;
          copy.height = source.height;
          const context = copy.getContext('2d', { willReadFrequently: true });
          context.drawImage(source, 0, 0);
          const { width, height } = copy;
          const { data } = context.getImageData(0, 0, width, height);
          let fraction = 0, row = null;
          for (let y = Math.ceil(height * .73); y < height - 3; y++) {
            let switches = 0;
            for (let i = 1; i <= 30; i++) {
              const x = Math.floor(width * i / 31);
              const a = 4 * ((y - 2) * width + x), b = 4 * ((y + 2) * width + x);
              const brighter = data[b] - data[a] > 20 && data[b + 1] - data[a + 1] > 14;
              if (brighter) switches++;
            }
            if (switches / 30 > fraction) { fraction = switches / 30; row = y / height; }
          }
          return { fraction, row, png: capture || fraction >= .65 ? copy.toDataURL('image/png').split(',')[1] : null };
        }, save);
        if (pixel.png) await writeFile(resolve(output, `${label}-${device}-${angle}.png`), Buffer.from(pixel.png, 'base64'));
        assert.ok(pixel.fraction < .65, `${device} ${label} at tilt ${angle}: ${JSON.stringify({ fraction: pixel.fraction, row: pixel.row })}`);
      }
      for (const near of [false, true]) {
        await button('群島全景').click();
        if (!near) for (let i = 0; i < 3; i++) await button('縮小地圖').click();
        await canvas.focus();
        if (near) for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowLeft');
        let atLowerLimit;
        for (let angle = 1; angle <= 10; angle++) {
          await page.keyboard.press('ArrowDown');
          if (angle >= 3) await waterEdge(near ? 'overview' : 'wide', angle, [3, 7, 10].includes(angle));
          if (angle === 6) atLowerLimit = await canvas.evaluate(node => node.toDataURL());
        }
        assert.equal(await canvas.evaluate(node => node.toDataURL()) === atLowerLimit, true, 'repeated downward tilts stop at the same view');
        await button('切換日夜').click();
        await waterEdge(near ? 'overview-night' : 'wide-night', 10, true);
        await button('切換日夜').click();
      }
      assert.deepEqual(errors, []);
      console.log(`${device} (${width}×${height}): sea coverage passed at all tested tilts, both zoom levels and day/night`);
      await page.close();
      continue;
    }
    assert.equal(await page.locator('.atlas-celestial').count(), 0);
    const promo = page.locator('#promo-strip');
    assert.equal(await promo.locator('button').count(), 2);
    assert.equal(await promo.locator('button:visible').count(), 2);
    assert.ok(await map.locator('#promo-strip').isVisible());
    assert.equal(await page.locator('[data-action=promo-manage]').isVisible(), true);
    assert.equal(await promo.innerText(), '');
    assert.equal(await page.getByRole('link', { name: '學程官網' }).getAttribute('href'), 'https://lass.artsoc.scu.edu.tw/subabout/2/10');
    const checkHud = async () => {
      await frame();
      const [billboard, weather, heading, tools] = await map.evaluate(node =>
        ['#promo-strip', '[data-action=weather]', '.map-overview', '#tool-dock'].map(selector => {
          const { x, y, width, height } = node.querySelector(selector).getBoundingClientRect();
          return { x, y, width, height };
        }));
      assert.ok(billboard.x + billboard.width <= weather.x - 2, JSON.stringify({ billboard, weather }));
      assert.ok(Math.abs(billboard.y - weather.y) < 3 && Math.abs(heading.y - weather.y) < 3, 'same top row');
      assert.ok(heading.x + heading.width <= billboard.x - 2, 'overview left of the carousel');
      assert.ok(tools.y >= heading.y + heading.height && Math.abs(tools.x - heading.x) < 2, 'vertical tool dock');
      const photo = await promo.locator('#promo-thumb').boundingBox();
      const minimum = { desktop: 315, small: 145, mobile: 190, large: 223, landscape: 155 }[device];
      assert.ok(photo.width >= minimum && photo.height >= minimum * .55, JSON.stringify({ device, photo }));
      assert.ok(Math.abs(photo.width / photo.height - 16 / 9) < .04, 'poster frame ratio');
      for (const arrow of await promo.locator('button').all()) {
        const bounds = await arrow.boundingBox();
        assert.ok(bounds.width >= 44 && bounds.height >= 44);
      }
    };
    await checkHud();
    await button('上一張').click();
    assert.equal(await promo.locator('#promo-thumb').getAttribute('alt'), '想法廣場');
    await button('下一張').focus();
    await page.keyboard.press('Enter');
    assert.equal(await promo.locator('#promo-thumb').getAttribute('alt'), '東吳人權學程');
    await page.keyboard.press('ArrowRight');
    assert.equal(await promo.locator('#promo-thumb').getAttribute('alt'), '探索人權群島');
    if (device === 'desktop' || device === 'mobile') {
      for (const [width, height] of [[960, 540], [540, 960], [640, 640]]) {
        const photo = await promo.locator('#promo-thumb').evaluate(async (img, [w, h]) => {
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const paint = canvas.getContext('2d');
          paint.fillStyle = '#f0bc61';
          paint.fillRect(0, 0, w, h);
          paint.strokeStyle = '#375f69';
          paint.lineWidth = 16;
          paint.strokeRect(8, 8, w - 16, h - 16);
          img.src = canvas.toDataURL('image/png');
          await img.decode();
          return { width: img.naturalWidth, height: img.naturalHeight, fit: getComputedStyle(img).objectFit };
        }, [width, height]);
        assert.deepEqual(photo, { width, height, fit: 'contain' });
        await promo.screenshot({ path: resolve(output, `poster-${width}x${height}-${device}.png`) });
      }
      await button('上一張').click();
      await button('下一張').click();
    }
    await button('更多地圖工具').click();
    const panel = map.locator('#tool-panel');
    assert.equal(await panel.isVisible(), true);
    const [pauseBounds, orbitBounds] = await Promise.all([panel.locator('button').nth(0).boundingBox(), panel.locator('button').nth(1).boundingBox()]);
    assert.ok(pauseBounds.y < orbitBounds.y && pauseBounds.x === orbitBounds.x);
    await button('收合地圖工具').click();
    if (mobile) {
      const size = await map.boundingBox();
      if (device !== 'landscape') assert.ok(size.width >= width - 4 && size.height >= height * .735);
      await button('展開地圖').click();
      assert.ok(await map.evaluate(node => node.classList.contains('is-full-map')));
      await checkHud();
      await settle();
      await shot('fullscreen');
      await checkIslandNames();
      if (device === 'landscape') {
        await page.setViewportSize({ width: 900, height: 650 });
        await frame();
        assert.equal(await map.evaluate(node => node.classList.contains('is-full-map')), true);
        await button('關閉全畫面地圖').waitFor();
        await page.setViewportSize({ width, height });
        await frame();
      }
      await button('關閉全畫面地圖').click();
    }
    await shot('overview');
    for (let i = 0; i < 3; i++) await button('縮小地圖').click();
    await settle();
    await shot('furthest');
    await checkIslandNames();
    assert.ok(await checkLeaders(), 'furthest zoom leaders stay short');
    const overviewNames = await labels();
    await settle();
    assert.deepEqual(await labels(), overviewNames, 'an idle camera must not move labels');
    const start = await map.evaluate(node => {
      const canvas = node.querySelector('canvas'), rect = canvas.getBoundingClientRect();
      for (const fraction of [.3, .7, .45, .55]) for (const row of [.58, .66, .45]) {
        const x = Math.round(rect.x + rect.width * fraction), y = Math.round(rect.y + rect.height * row);
        if (document.elementFromPoint(x, y) === canvas && document.elementFromPoint(x + 15, y + 3) === canvas) return { x, y };
      }
    });
    assert.ok(start, 'map leaves room to drag');
    const projectedPins = () => map.locator('.map-labels .island-pin[data-island-id]')
      .evaluateAll(nodes => nodes.map(node => node.style.transform));
    const positions = await projectedPins();
    const touch = mobile ? await page.context().newCDPSession(page) : null;
    if (touch) {
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: start.x + 15, y: start.y + 3 }] });
    } else {
      await page.mouse.move(start.x, start.y);
      await page.mouse.down();
      await page.mouse.move(start.x + 15, start.y + 3, { steps: 4 });
    }
    await settle();
    assert.notDeepEqual(await projectedPins(), positions, 'labels follow projected islands');
    assert.deepEqual(await labels(), overviewNames, 'holding a drag preserves layout and viewport size');
    assert.ok(await checkLeaders(), 'leaders remain short during a drag');
    if (touch) await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    else await page.mouse.up();
    await settle();
    assert.equal((await labels()).canvas, overviewNames.canvas);
    const settledNames = await labels();
    await settle();
    assert.deepEqual(await labels(), settledNames, 'labels settle once after drag');
    if (device === 'mobile') {
      await map.locator('canvas').scrollIntoViewIfNeeded();
      const zoom = async () => Number.parseInt(await page.locator('#zoom-level').textContent());
      const point = await map.evaluate(node => {
        const canvas = node.querySelector('canvas'), rect = canvas.getBoundingClientRect();
        for (const column of [.27, .72, .4, .6]) for (const row of [.56, .64, .75, .49]) {
          const x = Math.round(rect.x + rect.width * column), y = Math.round(rect.y + rect.height * row);
          if ([-15, 15].every(dx => document.elementFromPoint(x + dx, y) === canvas)) return { x, y };
        }
      });
      assert.ok(point, 'map leaves room for a two-finger gesture');
      const pinch = (type, spread) => touch.send('Input.dispatchTouchEvent', {
        type, touchPoints: spread ? [-spread, spread].map((dx, id) => ({ ...point, x: point.x + dx, id })) : []
      });
      const before = await zoom();
      await pinch('touchStart', 15);
      await pinch('touchMove', 20);
      await pinch('touchMove', 24);
      await settle();
      assert.ok(await zoom() > before, 'two-finger gesture zooms in');
      assert.deepEqual(await labels(), settledNames, 'pinch retains label offsets and names');
      assert.ok(await checkLeaders(), 'leaders remain short during a pinch');
      await pinch('touchEnd');
      await settle();
    }
    if (touch) await touch.detach();
    await button('群島全景').click();
    await settle();
    await checkIslandNames();
    if (hudOnly) {
      await islandNames.filter({ hasText: /^性/ }).click();
      assert.equal(await page.getByRole('heading', { name: '性別平等島', exact: true }).count(), 1);
      assert.deepEqual(errors, []);
      console.log(`${device} (${width}×${height}): stable island labels, eleven names and enlarged carousel passed`);
      await page.close();
      continue;
    }
    if (device === 'desktop') {
      await map.locator('canvas').focus();
      for (let i = 0; i < 13; i++) await page.keyboard.press('ArrowDown');
      await shot('sky-day');
      await button('切換日夜').click();
      await shot('sky-night');
      await button('切換日夜').click();
      await button('群島全景').click();
    }
    await visit('東吳校園');
    await shot('campus-day');
    await button('切換日夜').click();
    assert.equal(await button('切換日夜').getAttribute('aria-pressed'), 'true');
    await shot('campus-night');
    await button('切換日夜').click();
    await visit('社區醫院');
    await button('放大地圖').click();
    await shot('hospital-day');
    if (device === 'desktop' || device === 'mobile') {
      await button('切換日夜').click();
      await shot('hospital-night');
      await button('切換日夜').click();
      await modal('社區醫院');
      await button('觀看室內').click();
      await shot('hospital-interior');
    }
    await modal('遷徙共融候機室');
    await button('潮港海外島').click();
    await shot('overseas-day');
    if (device === 'desktop' || device === 'mobile') {
      await button('切換日夜').click();
      await shot('overseas-night');
      await button('切換日夜').click();
      await visit('港埠公設市場');
      await button('放大地圖').click();
      await shot('overseas-market');
      await visit('北丘觀景台');
      await settle();
      assert.ok(closeModels.has('/art/atlas-trueno.glb'), 'the car loads when approaching its route');
      await visit('人權海灘');
      await button('放大地圖').click();
      await shot('shore-slope');
    }
    if (device === 'desktop' || device === 'mobile') {
      await button('島民與設施').click();
      await button('代表人物').click();
      await page.locator('#directory-list [data-value=figure-1]').click();
      const name = await page.locator('#dialog h2').textContent();
      await button('跟著走').click();
      await map.scrollIntoViewIfNeeded();
      await frame();
      const canvas = await page.locator('#viewport canvas').boundingBox();
      const x = canvas.x + canvas.width / 2, y = canvas.y + canvas.height / 2 - (mobile ? 8 : 13);
      if (mobile) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await page.locator('#dialog[open] h2').getByText(name.trim(), { exact: true }).waitFor();
      await button('關閉').click();
      await button('島民與設施').click();
      await button('貓狗名冊').click();
      await page.locator('#directory-list [data-value=pet-1]').click();
      await button('去看看').click();
      await map.scrollIntoViewIfNeeded();
      await shot('cat-stance');
      assert.ok(closeModels.has('/art/cat-seasalt.glb'), 'the cat loads when approaching it');
      await button('更多地圖工具').click();
      await page.locator('[data-action=pause]').click();
      await page.waitForTimeout(1900);
      await page.locator('[data-action=pause]').click();
      await shot('cat-stride');
      await button('島民與設施').click();
      await button('貓狗名冊').click();
      await page.locator('#directory-list [data-value=pet-2]').click();
      const dog = (await page.locator('#dialog h2').textContent()).trim();
      await button('去看看').click();
      await shot('dog-stance');
      assert.ok(closeModels.has('/art/dog-natural.glb'), 'the dog loads when approaching it');
      const dogCanvas = await map.locator('canvas').boundingBox();
      const dogX = dogCanvas.x + dogCanvas.width / 2, dogY = dogCanvas.y + dogCanvas.height / 2 - 7;
      if (mobile) await page.touchscreen.tap(dogX, dogY);
      else await page.mouse.click(dogX, dogY);
      await page.locator('#dialog[open] h2').getByText(dog, { exact: true }).waitFor();
      await button('關閉').click();
      await button('島民與設施').click();
      await button('貓狗名冊').click();
      await page.locator('#directory-list [data-value=pet-9]').click();
      const catBehindBuilding = (await page.locator('#dialog h2').textContent()).trim();
      await button('去看看').click();
      await settle();
      await shot('cat-by-housing');
      assert.ok(closeModels.has('/art/cat-southwind.glb'), 'the housing cat streams its detail model');
      const catCanvas = await map.locator('canvas').boundingBox();
      const catX = catCanvas.x + catCanvas.width / 2, catY = catCanvas.y + catCanvas.height / 2 - 8;
      if (mobile) await page.touchscreen.tap(catX, catY);
      else await page.mouse.click(catX, catY);
      await page.locator('#dialog[open] h2').getByText(catBehindBuilding, { exact: true }).waitFor();
    }
    assert.deepEqual(errors, []);
    console.log(`${device} (${width}×${height}): all eight paving maps, eleven island labels, navigation and day/night passed`);
    await page.close();
  }
} finally {
  await browser.close();
}
