import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { badge } from '../src/enamel.js';
import { installIcons } from '../src/icons.js';

const read = file => readFileSync(new URL('../' + file, import.meta.url), 'utf8');
const art = read('src/enamel.svg');
const ids = Array.from(art.matchAll(/<symbol id="([^"]+)"/g), match => match[1]);

test('illustrated buttons reuse a single local symbol and preserve the accessible label', () => {
  const elements = Array.from(read('index.html').matchAll(/data-icon="([^"]+)"/g),
    match => ({dataset: {icon:match[1]}}));
  const root = { querySelectorAll: () => elements };
  installIcons(root);
  assert.equal(ids.length, new Set(ids).size);
  assert.doesNotMatch(art, /<image\b|<script\b|href=["'](?!#)/);
  for (const {dataset:{icon}, innerHTML} of elements) {
    assert.match(innerHTML, /aria-hidden="true"/, icon);
    if (icon.startsWith('enamel-')) {
      assert.ok(ids.includes(icon), icon);
      assert.ok(innerHTML.includes('href="#' + icon + '"'), icon);
      assert.match(innerHTML, /focusable="false"/);
    } else {
      assert.doesNotMatch(innerHTML, /<use\b/);
    }
  }
  for (const icon of ['train','scroll','compass','camera','duck','globe']) {
    assert.ok(elements.some(el => el.dataset.icon === 'enamel-' + icon), icon);
  }
});

test('contextual badges are decorative even when used outside an icon placeholder', () => {
  for (const icon of ['gate', 'stack', 'boat', 'room', 'walk', 'camera', 'globe']) {
    assert.ok(ids.includes('enamel-' + icon));
    const svg = badge(icon, 16);
    assert.match(svg, /width="16" height="16"/);
    assert.match(svg, /aria-hidden="true"/);
    assert.equal(svg.replace(/<[^>]*>/g, ''), '');
  }
  assert.equal(badge('"></svg>'), '');
  assert.equal(badge('gate', NaN), '');
});
