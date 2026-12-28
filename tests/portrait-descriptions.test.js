import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { test } from 'node:test';
import { representatives } from '../src/citizens.js';
import englishText from '../src/english-education.json' with { type: 'json' };
import { figurePortrait } from '../src/figure-photos.js';
import { portraitDescriptions } from '../src/portrait-descriptions.js';

test('each representative portrait has a transcript and a matching manual audio track', () => {
  const photographed = representatives.filter(person => !person.staticExhibit);
  assert.deepEqual(Object.keys(portraitDescriptions).sort(), photographed.map(({ id }) => id).sort());
  for (const person of photographed) {
    const { id } = person;
    const source = `/portraits/audio/${id}.mp3`;
    const descriptionId = `atlas-portrait-description-${id}`;
    const markup = figurePortrait(person, { selectable: true });
    assert.ok(markup.includes(`aria-details="${descriptionId}"`), id);
    assert.ok(markup.includes(`id="${descriptionId}" tabindex="0" data-text-block>${portraitDescriptions[id]}`), id);
    assert.ok(markup.includes(`<audio src="${source}" controls preload="none"`), id);
    assert.doesNotMatch(markup, /\bautoplay\b/, id);
    assert.ok(statSync(new URL(`../public${source}`, import.meta.url)).size > 0, id);
  }
  const lei = figurePortrait(representatives.find(person => person.name === '雷震'), { selectable: true });
  assert.match(lei, /archives\.sinica\.edu\.tw\/collectionDetail\/1\/2/);
  assert.doesNotMatch(lei, /<(?:img|audio)\b/);
});

test('portrait descriptions are linked to the image and have a local English recording for every translated transcript', () => {
  for (const [id, transcript] of Object.entries(portraitDescriptions)) {
    const person = representatives.find(item => item.id === id);
    const markup = figurePortrait(person, { selectable: true });
    const target = `atlas-portrait-description-${id}`;
    assert.match(markup, new RegExp(`<img [^>]*aria-describedby="${target}"`), id);
    assert.match(markup, new RegExp(`<audio [^>]*aria-details="${target}"`), id);
    assert.ok(englishText[transcript], id);
    const data = readFileSync(new URL(`../public/portraits/audio/en/${id}.mp3`, import.meta.url));
    assert.ok(data.length > 10000, id);
    assert.ok(data.subarray(0, 256).includes(`English audio description • ${id}\0`), id);
  }
});
