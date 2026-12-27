import test from 'node:test';
import assert from 'node:assert/strict';
import { lessonLink, lessonTopics } from '../src/lesson-route.js';
import { tour } from '../src/content.js';

test('classroom links only contain ordered, distinct issues, never private page parameters', () => {
  const ids = ['justice', 'soochow', 'gender', 'justice', null, '<script>'];
  assert.deepEqual(lessonTopics(ids), ['justice', 'gender']);
  assert.deepEqual(lessonTopics({}), []);
  assert.deepEqual(lessonTopics(tour), tour.slice(1));
  assert.equal(lessonLink('https://atlas.test/?unrelated=omit#map', ids), 'https://atlas.test/#lesson=justice,gender');
});
