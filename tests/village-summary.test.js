import test from 'node:test';
import assert from 'node:assert/strict';
import { facilityReferences } from '../src/building-references.js';
import { villageHomeSummary, villageOverview, villageSource } from '../src/editorial.js';
import { textArticle } from '../src/text-content.js';
import { villageHomes } from '../src/village-layout.js';

test('each village home has one room summary and a collapsed, sourced design note in both languages', () => {
  assert.equal(villageHomes.length, 10);
  for (const home of villageHomes) {
    assert.equal(home.rooms, 2);
    assert.equal(home.interior, true);
    for (const english of [false, true]) {
      const card = villageHomeSummary(home, facilityReferences[home.id], english);
      assert.match(card, english ? /2 private suites, one per resident/ : /2 間獨立套房，每人一間/);
      assert.ok(!card.includes(home.intro) && !card.includes(villageOverview));
      assert.equal(card.split(home.source).length, 2);
      assert.match(card, /<details[^>]*><summary>[^<]+<\/summary>[\s\S]*<a .*<\/a>[\s\S]*<\/details>/);
      assert.doesNotMatch(card, /<details[^>]*\bopen\b/);
      assert.match(card, english ? /Taketomi Island, Okinawa/ : /沖繩竹富島/);
      if (english) assert.doesNotMatch(card, /\p{Script=Han}/u);
    }
  }
});

test('the text edition retains its shared village note, archive, home names and two prompts', () => {
  const html = textArticle();
  assert.equal(html.split(villageOverview).length, 2);
  assert.equal(html.split(villageSource).length, 2);
  for (const home of villageHomes) assert.ok(html.includes(home.name));
  assert.deepEqual(Array.from(html.matchAll(/data-rights-question="red-tile-home-(\d+)"/g), match => match[1]), ['3', '4']);
});
