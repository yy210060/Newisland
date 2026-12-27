import assert from 'node:assert/strict';
import test from 'node:test';
import { Box3 } from 'three';
import { createSeasonalEvents } from '../src/seasonal-events.js';
import { groundById } from '../src/islands.js';
import { memorialId } from '../src/memorial.js';

test('Taipei midnight replaces the lantern festival for Human Rights Day, then restores it',()=>{
  const {group,update} = createSeasonalEvents();
  const day = Date.parse('2026-12-09T16:00:00Z');
  update(day-2,false);
  assert.equal(group.name,'冬季燈節');
  const lanterns=group.children[0], daylight=lanterns.material.color.clone();
  update(day-1,true);
  assert.equal(group.children[0],lanterns);
  assert.ok(lanterns.material.color.r>daylight.r);
  let disposed=false;
  lanterns.geometry.addEventListener('dispose',()=>{disposed=true;});
  update(day,true);
  assert.ok(disposed);
  assert.match(group.name,/世界人權日.*尊嚴與權利/);
  assert.equal(group.children.length,2);
  const sign=group.children[0];
  update(day+86399999,false);
  assert.equal(group.children[0],sign);
  update(day+86400000,true);
  assert.equal(group.name,'冬季燈節');
  assert.equal(group.children.length,1);
});

test('seasonal exhibits use existing elevated anchors, with no new walking obstruction',()=>{
  const {group,update} = createSeasonalEvents();
  for (const [date,id,clearance,footprint] of [
    ['01-01','learning-island',4.33,[-5.4,.45,-2.25,-1.76]],
    ['03-01','soochow',1.95,[5.8,8,3.7,4.75]],
    ['06-01','beach-island',2.40,[2.4,6.3,.18,4.4]],
    ['09-01','mall-island',3.3,[-8.3,-1.2,5.7,6.2]],
    ['12-10','soochow',4.0,[-1.76,1.76,2.9,3.26]]
  ]) {
    update(Date.parse('2026-'+date+'T12:00:00+08:00'),false);
    const island=groundById.get(id);
    assert.equal(group.userData.area,id);
    assert.notEqual(group.userData.area,memorialId);
    assert.ok(group.children.length <= 2);
    assert.equal(group.position.x,island.x);
    assert.equal(group.position.z,island.z);
    const {min,max}=new Box3().setFromObject(group,true).translate(group.position.clone().negate());
    assert.ok(min.y>=clearance);
    const [west,east,north,south]=footprint;
    assert.ok(min.x>=west && max.x<=east && min.z>=north && max.z<=south);
    assert.ok(group.children.reduce((n,m)=>n+m.geometry.index.count,0)<3600*3);
  }
});
