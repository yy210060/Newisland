import test from 'node:test';
import assert from 'node:assert/strict';
import {morningStaff} from '../src/morning-street.js';
import {activity,prepareActivity} from '../src/scene-activities.js';
import {terrainSampler} from '../src/terrain.js';
import {groundById} from '../src/islands.js';
import {walkwayOpen} from '../src/routes.js';

test('morning routines and the evening dog walk avoid public paths and freeze in reduced motion',()=>{
  for(const a of morningStaff){
    const job=prepareActivity(a),g=groundById.get(a.island),height=terrainSampler(g);
    const sample=(time,hour=7,rain=false,still=false)=>activity(a,job,time,still,null,{hour,rain});
    const dog=job.action==='stroll';
    assert.equal(sample(0).hidden,false);
    assert.equal(sample(0,18).hidden,!dog);
    assert(sample(0,7,true).hidden&&sample(0,12).hidden&&sample(0,23).hidden);
    assert.deepEqual(sample(0,7,false,true),sample(38,7,false,true));
    let prior=sample(0);
    for(let i=1;i<=job.period*30;i++){
      const p=sample(i/30);
      assert(Math.hypot(p.x-prior.x,p.z-prior.z)<.06);
      assert(walkwayOpen(g,p.x,p.z,dog?.93:.45));
      assert(Math.abs(height(p.x,p.z)-1.65)<.03);
      prior=p;
    }
  }
});

test('four paws lift in sequence while the leash remains attached with slack',()=>{
  const a=morningStaff.find(a=>a.job.action==='stroll'),job=prepareActivity(a);
  const elevated=new Set(),contacts=new Set();
  const noop=()=>{};
  for(let i=0;i<job.period*30;i++){
    const p=activity(a,job,i/30,false,null,{hour:7}),hands={},links=[],feet=[];
    const draw={B:noop,D:noop,joint:noop,rod:(color,start,end)=>links.push([start,end]),
      O:(color,x,y,z)=>{if(y<.07&&x>.3)feet.push([x,y,z]);}};
    job.perform(draw,{p,hands,left:noop,right:(...coords)=>hands.R=coords,t:p.beat});
    assert.deepEqual(links[0][0],hands.R);
    for(let n=1;n<6;n++)assert.deepEqual(links[n-1][1],links[n][0]);
    assert(links[2][1][1]<(hands.R[1]+links[5][1][1])/2-.07);
    assert.equal(feet.length,4);
    assert(feet.every(([,y])=>y>=.024&&y<.07));
    if(p.motion===1){
      const raised=feet.map(([,y],n)=>y>.035?n:-1).filter(n=>n>=0);
      raised.forEach(n=>elevated.add(n));
      contacts.add(raised.length);
    }
  }
  assert.equal(elevated.size,4);
  assert.deepEqual([...contacts].sort(),[1,2]);
});
