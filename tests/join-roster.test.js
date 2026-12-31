import test from 'node:test';
import assert from 'node:assert/strict';
import {joinRoster,nextNeighbour} from '../src/join-roster.js';
import {residents} from '../src/citizens.js';
import {applyRoster} from '../src/studio-data.js';

test('a roster that has not loaded does not offer any claim',()=>{
  for(const state of ['loading','error']){
    assert.deepEqual(joinRoster(residents,new Map(),state),{state});
  }
});

test('only the current owner goes to a personal home, with existing data untouched',()=>{
  const people=structuredClone(residents);
  const profiles=new Map([
    [people[0].id,{mine:false,nickname:'Neighbour'}],
    [people[1].id,{mine:true,nickname:'Owner',outfit:'clay'}]
  ]);
  applyRoster(people,profiles);
  const previous=structuredClone({people,profiles});
  const choice=joinRoster(people,profiles,'ready','art');
  assert.equal(choice.state,'owner');
  assert.equal(choice.own,people[1]);
  assert.equal(choice.available,undefined);
  assert.deepEqual({people,profiles},previous);
});

test('available list excludes existing claims and falls back when a hobby fills up',()=>{
  const people=structuredClone(residents);
  const profiles=new Map([[people[0].id,{mine:false}]]);
  applyRoster(people,profiles);
  const open=joinRoster(people,profiles,'ready','art');
  assert.equal(open.filter,'art');
  assert.equal(open.available.length,people.length-1);
  assert.ok(!open.available.includes(people[0]));
  assert.ok(open.available.some(p=>!p.studioInterest));
  for(const p of people.filter(p=>p.studioInterest==='art'))profiles.set(p.id,{mine:false});
  const left=joinRoster(people,profiles,'ready','art');
  assert.equal(left.filter,'');
  assert.ok(!left.choices.includes('art'));
  for(const p of people)profiles.set(p.id,{mine:false});
  assert.deepEqual(joinRoster(people,profiles,'ready'),{state:'full'});
});

test('shuffle can reach every other neighbour and handles a single match',()=>{
  assert.equal(nextNeighbour(1,0),0);
  for(const count of [2,6,residents.length]){
    for(let i=0;i<count;i++){
      const possible=new Set();
      for(let j=0;j<count-1;j++)possible.add(nextNeighbour(count,i,()=>(j+.5)/(count-1)));
      assert.equal(possible.size,count-1);
      assert.ok(!possible.has(i));
      assert.ok(Math.min(...possible)>=0&&Math.max(...possible)<count);
    }
  }
});
