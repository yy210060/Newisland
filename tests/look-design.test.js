import test from 'node:test';
import assert from 'node:assert/strict';
import {residents,animals,servicePeople,representatives} from '../src/citizens.js';
import {canDesign,defaultLook,lookOptions,validateLook} from '../src/look-design.js';

test('the wardrobe accepts only enumerated IDs with all required fields',()=>{
  const valid=defaultLook(residents[0]);
  assert.ok(valid);
  assert.deepEqual(validateLook(valid),valid);
  for(const invalid of [null,{},Object.values(valid),{...valid,extra:true},{...valid,body:11},
    {...valid,skin:'url(https://example.org)'},{...valid,bag:'constructor'}])assert.equal(validateLook(invalid),null);
  for(const field of lookOptions){
    const omitted={...valid};delete omitted[field.key];
    assert.equal(validateLook(omitted),null);
    for(const {id,zh,en} of field.choices){
      assert.ok(zh&&en&&validateLook({...valid,[field.key]:id}));
    }
  }
});

test('ordinary residents have deterministic individual looks, with protected groups excluded',()=>{
  const writable=residents.filter(canDesign);
  assert.equal(writable.length,47);
  const signatures=new Set();
  for(const p of writable){
    const fresh=defaultLook(p);
    assert.deepEqual(validateLook(fresh),fresh);
    assert.deepEqual(defaultLook({...p,name:'other'}),fresh);
    signatures.add(JSON.stringify(fresh));
  }
  assert.equal(signatures.size,writable.length);
  for(const p of [...residents.filter(p=>!canDesign(p)),...animals,...servicePeople,...representatives]){
    assert.equal(defaultLook(p),null);
  }
});

import {lookHeight,occasionLook,occasions} from '../src/look-design.js';

test('weather kits preserve the same body, face and height, even with a saved outfit',()=>{
  const resident=residents[0],design=defaultLook(resident),base={...design};
  const wardrobe={rain:{...design,shirt:'berry',height:'short',hair:'shaved'}};
  for(const occasion of occasions){
    const look=occasionLook(design,occasion,wardrobe);
    assert.deepEqual(validateLook(look),look);
    for(const key of ['height','body','skin','face','eyes','hair','hairColor','beard'])assert.equal(look[key],base[key]);
    assert.equal(lookHeight({...resident,design}),lookHeight({...resident,design:look}));
    if(occasion==='rain')assert.equal(look.shirt,'berry');
  }
  assert.equal(wardrobe.rain.hair,'shaved');
  assert.deepEqual(design,base);
  assert.equal(lookHeight({...servicePeople[0],design:{height:'short'}}),1);
});
