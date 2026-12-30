import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {cast} from '../src/play/actors.js';
import {clock,blank} from '../src/play/motion.js';

test('articulated visitors, seated guests and athletes share a single draw and reset between frames',()=>{
  const g=new Group(),team=cast(g,[],{chair:true},false);
  for(const pose of ['walk','run','kick','carry','sit','wave','cheer','reach','swim','crouch','serve','throw','hit','jump','ride','sleep','stretch','pedal']){
    team.begin(4);
    for(let i=0;i<12;i++)team.actor(i,i,.1,1,.32,pose);
    team.end();
    const [batch]=g.children;
    assert.equal(g.children.length,1);
    assert.ok(batch.count>=300&&batch.count<=batch.instanceMatrix.count);
    assert.ok(batch.instanceMatrix.array.every(Number.isFinite));
  }
  team.begin(5);team.end();assert.equal(g.children[0].count,0);
});
test('same physical clock at 30, 60 and 120 Hz, single events and bounded background debt',()=>{
  for(const rate of [30,60,120]){
    let n=0,hits=0;
    const run=clock(),keys={...blank(),a:true};
    function tick(_,k){n++;if(k.a)hits++;}
    for(let i=0;i<rate;i++)run(1/rate,keys,tick);
    assert.equal(n,60);assert.equal(hits,1);run(30,keys,tick);assert.equal(n,66);
  }
});
