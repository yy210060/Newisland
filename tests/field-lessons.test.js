import {test} from 'node:test';
import assert from 'node:assert/strict';
import {regularIslands} from '../src/islands.js';
import {places} from '../src/places.js';
import {fieldLesson,roomLesson} from '../src/field-lessons.js';

const ids=['access','privacy','speech','education','health','flight','emergency',...regularIslands.map(i=>i.id)];
const hosts=['www.ohchr.org','digitallibrary.un.org','law.moj.gov.tw'];

test('all notebook entries, public services and field exhibits have bilingual lessons with specific official sources',()=>{
  assert.equal(ids.length,18);
  for(const english of [false,true]){
    const titles=new Set(),questions=new Set(),positions=new Set();
    for(const id of ids){
      const {title,source,url,concept,question,choices,answer}=fieldLesson(id,english);
      titles.add(title);
      questions.add(question);
      assert.match(source,english?/Articles? \d+/:/第 \d+ 條/,id);
      const link=new URL(url);
      assert.equal(link.protocol,'https:');
      assert.ok(hosts.includes(link.hostname),id);
      assert.ok(choices.length>=2 && choices.length<=3,id);
      assert.ok(Number.isInteger(answer) && answer>=0 && answer<choices.length,id);
      positions.add(answer);
      assert.equal(new Set(choices.map(c=>c.text)).size,choices.length,id);
      assert.equal(new Set(choices.map(c=>c.why)).size,choices.length,id);
      const copy=[title,concept,question,source,...choices.flatMap(c=>[c.text,c.why])];
      for(const text of copy){
        assert.ok(text.trim().length,id);
        assert.equal(/\p{Script=Han}/u.test(text),!english,id);
      }
    }
    assert.equal(titles.size,ids.length);
    assert.equal(questions.size,ids.length);
    assert.deepEqual([...positions].sort(),[0,1,2]);
  }
});

test('the English edition preserves the choice order, legal provisions and correct answer',()=>{
  for(const id of ids){
    const a=fieldLesson(id),b=fieldLesson(id,true);
    assert.equal(a.answer,b.answer,id);
    assert.equal(a.choices.length,b.choices.length,id);
    assert.deepEqual(a.source.match(/\d+/g),b.source.match(/\d+/g),id);
    assert.equal(new URL(a.url).hostname,new URL(b.url).hostname,id);
  }
  for(const id of ['transitional-justice','constructor','unknown',null])assert.equal(fieldLesson(id),null);
});


test('every room leads to a lesson, including health, evacuation, travel and housing',()=>{
  for(const place of places.filter(p=>p.interior))assert.ok(fieldLesson(roomLesson(place.id)),place.name);
  for(const [room,topic] of Object.entries({hospital:'health',airport:'flight',fire:'emergency','red-tile-home-3':'housing'})){
    assert.equal(roomLesson(room),topic);
  }
  assert.equal(roomLesson('constructor'),null);
});
