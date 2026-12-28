import assert from 'node:assert/strict';
import {test} from 'node:test';
import {localCastLoader} from '../src/cast-loader.js';

test('The close cast is optional, loaded once and a network interruption does not blank the map',async()=>{
  let loads=0,attached=0;
  const request=localCastLoader(()=>{attached++;},async()=>{
    if(!loads++)throw Error('offline');
    return {buildLocalCast:()=>({})};
  });
  assert.equal(loads,0);
  await request(0);
  await request(8500);
  assert.equal(loads,1);
  assert.equal(attached,0);
  await Promise.all([request(12100),request(12101),request(12200)]);
  await request(67100);
  assert.equal(attached,1);
  assert.equal(loads,2);
});
