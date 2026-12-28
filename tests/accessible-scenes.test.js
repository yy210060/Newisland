import test from 'node:test';
import assert from 'node:assert/strict';
import { extras } from '../src/scene-people.js';
import { sceneDescriptions, sceneParagraphs } from '../src/scene-descriptions.js';
import { memorialId } from '../src/memorial.js';
import { readingSizeOptions } from '../src/reading-preferences.js';
import ui from '../src/english-ui.json' with { type: 'json' };
import education from '../src/english-education.json' with { type: 'json' };
import { makeTranslator } from '../src/translator.js';

test('every location with background actors has a bilingual text equivalent', () => {
  const t = makeTranslator({ ...ui, ...education });
  const ids = new Set(sceneDescriptions.map(scene => scene.id));
  assert.equal(ids.size, sceneDescriptions.length);
  for (const actor of extras) assert.ok(ids.has(actor.island), actor.island);
  assert.equal(ids.has(memorialId), false);
  for (const { name, text } of sceneDescriptions) {
    assert.ok(name && text);
    assert.doesNotMatch(t(name) + t(text), /\p{Script=Han}/u, name);
  }
});

test('scene descriptions keep a stable text sequence and lead with the current place in dialogs', () => {
  const article = sceneParagraphs('', true);
  assert.equal(article.match(/tabindex="0" data-text-block/g).length, sceneDescriptions.length * 2);
  for (const { id, name } of sceneDescriptions) {
    const popup = sceneParagraphs(id);
    assert.ok(popup.startsWith('<h3>' + name + '</h3>'));
    assert.ok(!popup.includes('tabindex'));
  }
  assert.equal(sceneParagraphs('', true), article);
});

test('200 percent is an explicit option alongside previous text scales', () => {
  const options = readingSizeOptions('max');
  assert.match(options, /value="max" selected>200%/);
  assert.deepEqual(options.match(/\d+%/g), ['100%', '125%', '150%', '200%']);
});
