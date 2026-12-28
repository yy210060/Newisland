import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {activity,prepareActivity,additions} from '../src/scene-activities.js';
import {makeScenePeople,extras} from '../src/scene-people.js';
import {theaterStaff} from '../src/theater-life.js';
import {groundById} from '../src/islands.js';
import {dailyPosition} from '../src/daily-activity.js';
import {products} from '../src/life-data.js';

test('Taipei school hours, reading time and closure respect a frozen view',()=>{
  const cast=makeScenePeople();
  cast.showDetails({intersectsSphere:()=>true},new Vector3(),true,'learning-island','school');
  const count=hour=>{
    cast.update(220,true,null,{now:Date.UTC(2026,11,28)+(hour-8)*3600000});
    return cast.group.getObjectByName('local-foot-shadows').count;
  };
  assert.equal(count(7),0);
  assert.equal(count(7.5),6);
  assert.equal(count(16.5),6);
  assert.equal(count(18),0);
  for(const child of extras.filter(a=>a.island==='learning-island'&&a.role==='pupil')){
    const pose=activity(child,null,220,false,null,{hour:17});
    assert.equal(pose.action,'read');
    assert.equal(pose.sit,1);
    assert.equal(pose.motion,0);
  }
});

test('101 staff respond to actual checkout lanes and leave all registers clear',()=>{
  const staff=additions.filter(a=>a.job.room==='tower');
  assert.equal(staff.length,3);
  const mall=groundById.get('mall-island');
  const state={phase:'shop',destination:'tower',startsAt:0,endsAt:29000};
  for(const checkoutLane of [0,1,2]){
    const mark=new Vector3();
    dailyPosition({...state,checkoutLane},16,16000,{},0,mark);
    const shifts=hour=>staff.map(a=>activity(a,prepareActivity(a),16,false,null,{hour,positions:[mark]}));
    const poses=shifts(12);
    assert.deepEqual(poses.map(p=>p.customer),staff.map((_,i)=>i===checkoutLane));
    for(const p of poses)assert(mark.distanceTo(new Vector3(mall.x+p.x,1.63,mall.z+p.z))>.9);
    assert(shifts(22).every(p=>p.hidden));
    for(const product of products)for(let t=10000;t<=15000;t+=25){
      dailyPosition({...state,checkoutLane,product:product.name},t/1000,t,{},0,mark);
      for(const p of poses)assert(Math.hypot(mark.x-mall.x-p.x,mark.z-mall.z-p.z)>.9,
        product.name+' lane '+checkoutLane+' at '+t);
    }
  }
});

test('Shengping visitor enters before the usher, on steps, and leaves after the usher',()=>{
  const [usher,guest]=theaterStaff.map(a=>{
    const job=prepareActivity(a);
    return (t,hour=12,still=false)=>activity(a,job,t,still,null,{hour});
  });
  assert.equal(guest(6).action,'ticket');
  assert.equal(usher(6).action,'admit');
  assert(guest(18).hidden&&!usher(18).hidden);
  assert(guest(49).hidden&&!usher(49).hidden);
  for(const pose of [guest,usher]){
    assert(pose(6,21).hidden);
    assert.deepEqual(pose(6,11,true),pose(43,11,true));
    let prev=pose(0);
    for(let i=1;i<=1800;i++){
      const p=pose(i/30);
      if(p.z< -6.5)assert(Math.abs(p.y-7.889)<.01);
      assert(Math.hypot(p.x-prev.x,p.y-prev.y,p.z-prev.z)<.06);
      prev=p;
    }
  }
});
