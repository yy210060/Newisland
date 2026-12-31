import {test} from 'node:test';
import assert from 'node:assert/strict';
import {tour} from '../src/content.js';
import {memorialId} from '../src/memorial.js';
import {textArticle} from '../src/text-content.js';
import {caseReading} from '../src/rights-reading.js';
import {nearbyReading} from '../src/city-reading.js';
import {places} from '../src/places.js';
import {catalog} from '../src/play/catalog.js';

test('venues, lessons and activities can open verified documents without gamifying memorials',()=>{
  for(const [kind,ids,expected] of [['place',places.map(p=>p.id),15],['activity',catalog(false).items.map(g=>g.id),9],['lesson',tour,10]]){
    const topics=ids.map(id=>nearbyReading(id,kind)).filter(Boolean);
    assert.equal(topics.length,expected);
    for(const id of topics){
      assert.notEqual(id,memorialId);
      for(const english of [true,false])assert.match(caseReading(id,{english,place:true}),/class="case-entry"/);
    }
  }
  assert.equal(caseReading(memorialId,{place:true}),'');
  assert.doesNotMatch(caseReading(memorialId),/<button|class="lab/);
  assert.equal(caseReading('constructor'),'');
});
test('all source texts and perspectives work without JavaScript and are keyboard selectable',()=>{
  const html=textArticle();
  for(const topic of tour.slice(1)){
    const doc=caseReading(topic,{selectable:true});
    assert.ok(html.includes(doc));
    assert.equal(html.split('id="text-'+topic+'-source"').length,2);
    assert.doesNotMatch(doc,/<button|<details/);
    for(const p of doc.matchAll(/<(?:p|h3|h4)\b[^>]*>/g))assert.match(p[0],/data-text-block/);
  }
  for(const link of html.matchAll(/href="#(text-[\w-]+-source)"/g))assert.ok(html.includes('id="'+link[1]+'"'));
});
