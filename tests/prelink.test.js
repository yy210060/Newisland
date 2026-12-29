import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh} from 'three';
import {programQueue} from '../src/prelink.js';

test('shader warmup deduplicates shared materials without reparenting scene objects',()=>{
  const scene=new Group(),one=new Mesh(),two=one.clone(),hidden=new Mesh();
  hidden.visible=false;
  scene.add(one,two,hidden);
  const calls=[];
  const compile=programQueue({
    compile(group){calls.push(...group.children);},
    getContext(){return {flush(){}};}
  },scene);
  compile(scene);
  compile(scene);
  assert.deepEqual(calls,[one]);
  assert.equal(one.parent,scene);
  assert.deepEqual(scene.children,[one,two,hidden]);
});
test('failure to precompile does not prevent regular rendering or repeat the failed work',()=>{
  let tried=0;
  const compile=programQueue({compile(){tried++;throw Error('unavailable');}});
  compile(new Mesh());
  compile(new Mesh());
  assert.equal(tried,1);
});
