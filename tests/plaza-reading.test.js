import {test} from 'node:test';
import assert from 'node:assert/strict';
import {discussionSource} from '../src/plaza-reading.js';
import {tour} from '../src/content.js';
import {memorialId} from '../src/memorial.js';
test('public context is read-only, bilingual and from a checked source',()=>{
  for(const id of tour){
    const zh=discussionSource(id,false),en=discussionSource(id,true);
    assert.match(zh,/\p{Script=Han}/u);
    assert.doesNotMatch(en,/\p{Script=Han}/u);
    assert.doesNotMatch(zh+en,/<(textarea|input|button)|localStorage/);
    if(id===memorialId)assert.doesNotMatch(zh+en,/<details>|For discussion/);
    else assert.match(zh,/href="https:/);
  }
  assert.equal(discussionSource('__proto__'), '');
});
