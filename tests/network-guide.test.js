import test from 'node:test';
import assert from 'node:assert/strict';
import {networkRoute,networkStops} from '../src/network-guide.js';
import {westPosition} from '../src/west-bay-position.js';
import {westPeriod} from '../src/west-bay-service.js';
test('every transit stop is reachable and the train runs in one direction',()=>{
  for(const a of networkStops)for(const b of networkStops){
    const steps=networkRoute(a,b);
    if(a===b){assert.equal(steps.length,0);continue;}
    assert.equal(steps[0].from,a);
    assert.equal(steps.at(-1).to,b);
    for(let i=1;i<steps.length;i++)assert.equal(steps[i-1].to,steps[i].from);
  }
  const outward=networkRoute('社區醫院','海陶工坊');
  assert.deepEqual(outward.map(s=>s.route),['B1','walk','R','R','R','walk','F','B2']);
  assert.equal(networkRoute('社區醫院','海風摩天輪').reduce((n,s)=>n+s.seconds,0),114);
  assert.equal(networkRoute('想法廣場','東吳人權學程')[0].seconds,28);
  assert.equal(networkRoute('安居站','自由廣場站').some(s=>s.route==='R'&&s.from==='安居站'&&s.to==='自由廣場站'),false);
});
test('low amplitude roll is confined to turns and levels before the doors open',()=>{
  let max=0;
  for(let i=0;i<westPeriod*20;i++){
    const p=westPosition(i/20);
    if(p.atStop)assert.equal(p.roll,0);
    max=Math.max(max,Math.abs(p.roll));
  }
  assert(max>.005 && max<=.029);
});
