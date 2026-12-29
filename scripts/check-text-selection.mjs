import assert from 'node:assert/strict';
import { chromium } from 'playwright';

const base = process.env.ATLAS_QA_URL ?? 'http://127.0.0.1:4173';
const origin = new URL(base).origin;
const proxy = origin.startsWith('https:') && process.env.HTTPS_PROXY
  ? { server: new URL(process.env.HTTPS_PROXY).origin }
  : undefined;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE ?? '/usr/bin/chromium',
  proxy, args: ['--no-sandbox']
});
const normalize = value => value.replace(/\s+/g, ' ').trim();

async function coverage(article) {
  const result = await article.evaluate(root => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const missing = [];
    let chunks = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (!node.data.trim() || node.parentElement.closest('a, summary, [aria-hidden="true"]')) continue;
      chunks++;
      if (!node.parentElement.closest('[data-text-block][tabindex="0"]')) {
        missing.push(node.data.trim());
      }
    }
    return { chunks, missing };
  });
  assert.deepEqual(result.missing, [], 'All non-link text inside the atlas should have a keyboard stop');
  assert.ok(result.chunks > 0);
  return result.chunks;
}

async function check(path, viewport, mobile) {
  const context = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, ignoreHTTPSErrors: Boolean(proxy) });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await context.addInitScript(() => {
    localStorage.setItem('scu-atlas-access-v1', JSON.stringify({ size: 'extra', contrast: true }));
  });
  await context.route('**/api/**', route => {
    if (route.request().method() !== 'GET') return route.abort();
    const path = new URL(route.request().url()).pathname;
    const now = Date.now();
    return route.fulfill({ json: {
      '/api/residents': { records: [] }, '/api/animals': { records: [] },
      '/api/life': { states: [], now, epoch: now, travelEpoch: now }, '/api/plaza': { entries: [] }
    }[path] ?? {} });
  });
  try {
    const page = await context.newPage();
    await page.goto(new URL(path, base).href, { waitUntil: 'domcontentloaded' });
    const article = page.locator('#text-content');
    await article.waitFor();
    await page.evaluate(() => document.fonts.ready);
    // Street notes are initially collapsed. Open all reading disclosures
    // with the keyboard before checking the *complete* Tab sequence. Leave
    // audio-only disclosures closed so native media controls stay optional.
    for (const heading of await article.locator('details:has([data-text-block]) > summary').all()) {
      if (!await heading.evaluate(el => el.parentElement.open)) await heading.press('Space');
      assert.ok(await heading.evaluate(el => el.parentElement.open));
    }
    const chunks = await coverage(article);
    const blocks = await article.locator('[data-text-block]').count();
    assert.ok(blocks > 0);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), viewport.width);

    const entries = await article.evaluate(root => {
      const entries = [...root.querySelectorAll('[data-text-block], a[href], summary')];
      const focused = [];
      const selections = [];
      root.addEventListener('focusin', event => focused.push(entries.indexOf(event.target)));
      root.addEventListener('keydown', event => {
        // Never follow a link if focus order regresses during the test.
        if (event.key === 'Enter' && event.target.closest('a')) event.preventDefault();
      }, true);
      root.addEventListener('keyup', event => {
        if (event.key === 'Enter') {
          const range = window.getSelection();
          selections.push([entries.indexOf(event.target), range?.toString() ?? '', entries.indexOf(document.activeElement)]);
        }
      });
      window.textSelectionAudit = { focused, selections };
      return entries.map(element => [element.hasAttribute('data-text-block'), element.textContent]);
    });
    await article.getByRole('navigation').getByRole('link').first().focus();
    for (const [block] of entries.slice(1)) {
      await page.keyboard.press('Tab');
      if (block) await page.keyboard.press('Enter');
    }
    const { focused, selections } = await page.evaluate(() => window.textSelectionAudit);
    assert.deepEqual(focused, entries.map((_, i) => i), 'Tab order must visit every reading block and link in document order');
    const expected = entries.flatMap(([block, text], i) => block ? [[i, normalize(text), i]] : []);
    assert.deepEqual(selections.map(([i, text, focus]) => [i, normalize(text), focus]), expected,
      'Enter must select every complete block and keep focus on it');

    // Select the last reading block. Earlier editions ended in a source
    // link, while the scene descriptions end in a selectable paragraph.
    const [lastIndex] = expected.at(-1);
    for (let i = entries.length - 1; i > lastIndex; i--) await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Control+c');
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    assert.equal(normalize(clipboard), expected.at(-1)[1]);

    await page.getByText('用鍵盤選取正文', { exact: true }).press('Enter');
    const field = page.getByRole('textbox', { name: '純文字正文' });
    await field.focus();
    const plain = normalize(await field.inputValue());
    const readingTexts = await article.locator('[data-text-block]').evaluateAll(elements => elements.map(element => {
      const plainBlock = element.cloneNode(true);
      for (const hidden of plainBlock.querySelectorAll('[aria-hidden="true"]')) hidden.remove();
      return plainBlock.textContent;
    }));
    assert.deepEqual(readingTexts.filter(text => !plain.includes(normalize(text))), [], 'The selection field also contains the entire atlas');
    await field.press('Control+Home');
    await field.press('Shift+ArrowRight');
    assert.equal(await field.evaluate(element => element.selectionEnd - element.selectionStart), 1);
    console.log(path, { width: viewport.width, chunks, blocks, stops: entries.length });
  } finally {
    await context.close();
  }
}

try {
  await check('/#text', { width: 1440, height: 960 }, false);
  await check('/text.html', { width: 320, height: 720 }, true);
  const context = await browser.newContext({ javaScriptEnabled: false, ignoreHTTPSErrors: Boolean(proxy) });
  try {
    const page = await context.newPage();
    await page.goto(new URL('/text.html#text-people', base).href);
    await coverage(page.locator('#text-content'));
    console.log('Standalone fallback includes every text stop without JavaScript.');
  } finally {
    await context.close();
  }
} finally {
  await browser.close();
}
