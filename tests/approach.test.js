import test from 'node:test';
import assert from 'node:assert/strict';
import {approach} from '../src/approach.js';
import {localCastLoader} from '../src/cast-loader.js';

test('only the latest destination can prepare a street and the current view stays intact',()=>{
  const queue=[],seen=[];
  const streets=[0,40].map(x=>({island:{x,z:0,radius:8},create(){return {visible:true}}}));
  const look=approach({streets,school:{x:200,z:0},pets:target=>seen.push(target.x),
    enqueue:fn=>queue.push(fn),available:()=>true});
  look(0,{x:0,z:0},2,null,true);
  look(150,{x:1,z:0},2,{x:40,z:0},true);
  assert.equal(queue.length,1);
  queue.shift()();
  assert.deepEqual(seen,[40]);
  assert.equal(streets[0].edges,undefined);
  assert.equal(streets[1].edges.visible,false);
  look(250,{x:3,z:0},2,null,true);
  look(265,{x:3,z:0},1,null,false);
  queue.shift()();
  assert.equal(streets[0].edges,undefined);
});
test('idle work looks ahead a limited distance and tolerates a pedestrian district',()=>{
  const leads=[];
  let rooms=0;
  const look=approach({streets:[{island:{x:45,z:0,radius:3},create(){}}],
    school:{x:45,z:0},pets:p=>leads.push(p.x),classroom:()=>++rooms,
    enqueue:f=>f(),available:()=>true});
  look(0,{x:0,z:0},2,null,true);
  look(100,{x:37,z:0},2,null,true);
  look(200,{x:45,z:0},3,null,true);
  assert.deepEqual(leads,[0,45,53]);
  assert.equal(rooms,1);
});
test('predictive import does not attach or duplicate a cast',async()=>{
  let loads=0,attached=0;
  const cast=localCastLoader(()=>attached++,async()=>{loads++;return {buildLocalCast(){}};});
  cast.warm();cast.warm();
  await Promise.resolve();
  assert.equal(attached,0);
  await cast(3);
  assert.deepEqual([loads,attached],[1,1]);
});
