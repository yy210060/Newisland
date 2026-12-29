import {test} from 'node:test';
import assert from 'node:assert/strict';
import {contactCache,readContact} from '../src/contact-cache.js';

test('reuse both static light channels byte-for-byte only for this atlas layout',()=>{
  const pixels=Uint8Array.of(1,0,254,255);
  const entry={version:'a',pixels};
  assert.equal(readContact(entry,'a',4),pixels);
  assert.equal(readContact(entry,'b',4),undefined);
  assert.equal(readContact(entry,'a',2),undefined);
  assert.equal(readContact({version:'a',pixels:[1,0,254,255]},'a',4),undefined);
  assert.equal(readContact(null,'a',4),undefined);
});
test('private or blocked storage uses the full painter without waiting',()=>{
  const cache=contactCache(), pixels=Uint8Array.of(19,88);
  assert.equal(cache.field('school','v1',2,()=>pixels),pixels);
  cache.finish();
  assert.deepEqual(performance.getEntriesByName('islands:shading').at(-1).detail,{hits:0,total:1});
});
