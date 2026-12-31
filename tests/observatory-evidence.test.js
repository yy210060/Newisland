import test from 'node:test';
import assert from 'node:assert/strict';
import {localizedStories} from '../src/observatory-stories.js';
import {evidence,pairing,recordRead} from '../src/observatory-evidence.js';
import {storyText,textExhibits} from '../src/observatory-reading.js';

test('all eight exhibits retain bilingual source locators in static and globe readers',()=>{
  for(const en of [false,true]){
    const items=localizedStories(en);
    const html=textExhibits({items,recommended:'hk',archives:[]},en);
    assert.equal(html.match(/class="geo-proof"/g).length,8);
    for(const item of items){
      const note=evidence(item,en);
      assert.ok(note.length>25);
      assert.equal(/\p{Script=Han}/u.test(note),!en);
      assert.ok(storyText(item,en).includes(note));
    }
  }
});
test('a different edition or a reordered source list does not inherit the built-in source annotation',()=>{
  const hk=localizedStories()[0];
  for(const replacement of [{lead:'新稿件'},{date:'2021-01-01'},{sources:hk.sources.slice().reverse()}]){
    assert.equal(evidence({...hk,...replacement},false),'');
  }
});
test('comparisons cite both records, keep warnings and allow keyboard selection of text blocks',()=>{
  const [hk,,ua]=localizedStories();
  const html=pairing(hk,ua,false,true);
  for(const s of [hk,ua])assert.ok(html.includes(s.sources[0].url));
  assert.match(html,/武裝衝突/);
  assert.doesNotMatch(html,/<p(?![^>]*data-text-block)/);
  assert.doesNotMatch(pairing({...hk,title:'<script>'},ua,false,false),/<script>/);
});
test('the notebook receives just the public edition reference when reading a story',()=>{
  const target=new EventTarget();
  let event;
  target.addEventListener('observatory:read',e=>event=e);
  const story={...localizedStories()[0],key:'hk-past'};
  recordRead(target,story);
  assert.equal(event.bubbles,true);
  assert.deepEqual(event.detail,{id:'hk',key:story.key,title:story.title,name:story.name});
});
