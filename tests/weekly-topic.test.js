import test from 'node:test';
import assert from 'node:assert/strict';
import { weeklyTopic } from '../src/weekly-topic.js';
import { facilityQuestions } from '../src/facility-questions.js';
import { islandById } from '../src/islands.js';
import { placesById } from '../src/places.js';
import { memorialId } from '../src/memorial.js';

const monday = Date.parse('2026-12-27T16:00:00Z');
const week = 7*86400000;

test('weekly discussions change at Monday midnight in Taipei across year boundaries',()=>{
  assert.notDeepEqual(weeklyTopic(monday-1), weeklyTopic(monday));
  assert.deepEqual(weeklyTopic(monday), weeklyTopic(monday+week-1));
  assert.deepEqual(weeklyTopic(monday), weeklyTopic(monday+12*week));
  assert.deepEqual(weeklyTopic(monday), weeklyTopic(monday-60*week));
});

test('each weekly discussion points to a live facility and a related non-memorial topic',()=>{
  const seen = new Set();
  for (let n=0;n<12;n++) {
    const {place,topic,question} = weeklyTopic(monday+n*week);
    const [id] = Object.entries(facilityQuestions).find(([,entry])=>entry[0]===question);
    assert.equal(placesById.get(id).name,place);
    assert.ok(islandById.has(topic) && facilityQuestions[id][1].includes(topic));
    assert.notEqual(topic,memorialId);
    seen.add(question);
  }
  assert.equal(seen.size,12);
});
