import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {onShift,soloMeal} from '../src/resident-day.js';
import {residentProps} from '../src/resident-props.js';
import {homeActivity} from '../src/resident-home.js';
import {residents} from '../src/citizens.js';
import {residentSchedule} from '../src/life-data.js';
import {dailyPosition} from '../src/daily-activity.js';

test('every resident takes a bite at their own table, never while crossing the room',()=>{
  for(const r of residents){
    const state={id:r.id,startsAt:0,endsAt:102000,phase:'sleep'};
    let ate=false;
    for(let t=0;t<24000;t+=100){
      const a=homeActivity(state,t),g={};
      if(!soloMeal(g,a))continue;
      assert(a.sit>=.96 && a.action==='meal');
      assert(g.bite>=0 && g.bite<=1);
      ate ||=g.bite>.84;
    }
    assert(ate);
  }
});

test('residents use a work folder, eat or drink between journeys in one shared batch',()=>{
  const items=new Set(),group=new Group(),props=residentProps(group,1);
  const point=new Vector3();
  for(const [index,r] of residents.entries()){
    const {phases}=residentSchedule(r);
    const state=Object.freeze({id:r.id,phase:'work',destination:r.job.at,startsAt:phases[2][0],endsAt:phases[3][0]});
    for(let now=state.startsAt;now<state.endsAt;now+=400){
      const gesture={};
      const pose=dailyPosition(state,now/1000,now,{},index,point);
      const item=onShift(gesture,state,now,index,pose,0);
      if(!item)continue;
      items.add(item);
      assert(now>state.startsAt+2000 && now<state.endsAt-2000);
      assert(!onShift({},state,now,index,pose,.9));
      props.start();props.show(item,point,1,1.4,gesture.sip);props.finish();
      assert(group.children[0].count<=8 && group.children[0].instanceMatrix.array.every(Number.isFinite));
    }
  }
  assert.deepEqual(items,new Set(['tea','folder','rice']));
  assert.equal(group.children.length,1);
});
