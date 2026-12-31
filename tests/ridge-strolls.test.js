import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ranges } from '../src/islands.js';
import { terrainSampler } from '../src/terrain.js';
import { summitRoad } from '../src/wuling-road.js';
import { buildMountainScenery } from '../src/mountain-scenery.js';
import { ridgeStop, ridgeStroll } from '../src/ridge-strolls.js';

function visitor(site,variant,t,guest=false,options={}) {
  return ridgeStroll({guest,point:new Vector3()},site,t,{variant,hour:10,duration:37,...options});
}

for(const island of ranges){
  const site = island.profile;
  test(site+' keeps both visitors above terrain, clear of walls and in walking distance of the return shuttle', () => {
    const boxes = [];
    const {group,ground} = buildMountainScenery({
      part(shape,x,y,z,w,h,d,paint,yaw,tilt) {
        if (shape==='box' && !tilt) boxes.push({x,y,z,w,h,d,c:Math.cos(yaw||0),s:Math.sin(yaw||0)});
      },lamp(){}
    },island,()=>{});
    for(const variant of [0,1,2]){
      const pad = ridgeStop(site,variant);
      const first = [visitor(site,variant,0),visitor(site,variant,0,true)];
      const last = first.map(m=>m.point);
      let travelled=0;
      for(let i=0;i<=370;i++){
        const pair = [visitor(site,variant,i/370), visitor(site,variant,i/370,true)];
        assert.ok(pair[0].point.distanceTo(pair[1].point)>.68);
        for(const [index,m] of pair.entries()){
          const p = m.point, x = p.x-island.x, z = p.z-island.z;
          assert.ok(Number.isFinite(m.angle));
          const step = last[index].distanceTo(p);
          assert.ok(step<.16,'jump on path '+variant);
          travelled+=step;
          last[index]=p;
          if(i%10)continue;
          assert.ok(p.y>=ground(x,z));
          for(const box of boxes){
            const dx=x-box.x, dz=z-box.z;
            if(Math.abs(dx*box.c-dz*box.s)>box.w/2+.17 || Math.abs(dz*box.c+dx*box.s)>box.d/2+.17)continue;
            assert.ok(box.y+box.h/2<p.y+.32 || box.y-box.h/2>p.y+.88,
              'blocked head or torso on path '+variant);
          }
        }
      }
      assert.ok(travelled>1.4);
      for (const [index,m] of first.entries()){
        assert.ok(m.point.distanceTo(last[index])<1e-6);
        assert.ok(m.point.distanceTo(pad)<3);
      }
    }
    if(site==='tashan'){
      const platform = group.getObjectByName('alishan-station-platform');
      assert.ok(Math.abs(visitor(site,2,.5).point.y - platform.position.y)<.001);
    }
  });
}

test('the accessible alternatives are level and never force a transfer to a seat or bike',()=>{
  for(const {profile:site} of ranges)for(const variant of [0,1,2]){
    const pad = ridgeStop(site,variant,true);
    for(const guest of [false,true]){
      const start = visitor(site,variant,0,guest,{accessible:true}).point;
      assert.ok(start.distanceTo(pad)<3);
      for(let i=0;i<=100;i++){
        const m = visitor(site,variant,i/100,guest,{accessible:true});
        assert.equal(m.point.y,start.y);
        assert.equal(m.sit,0);
        assert.equal(m.cycle,false);
        assert.equal(m.action,'walk');
      }
    }
  }
});

test('Jiufen uses the tea stools and the actual back row of the cinema, with time-sensitive captions',()=>{
  for(const guest of [false,true]){
    for(const [variant,action,x,z] of [[0,'meal',guest?-7.08:-8.45,-2.49],[2,'cinema',guest?4.29:2.79,-7.56]]){
      const m = visitor('qixing',variant,.5,guest,{duration:16});
      const island = ranges.find(i=>i.profile==='qixing');
      assert.equal(m.sit,1);
      assert.equal(m.action,action);
      assert.ok(Math.abs(m.point.x-island.x-x)<.001 && Math.abs(m.point.z-island.z-z)<.001);
    }
  }
  assert.match(visitor('qixing',1,.5,false,{hour:18}).label,/賞燈/);
  assert.match(visitor('tashan',0,.5,false,{hour:6}).label,/晨光/);
});

test('visitors stop before taking a photo, then stow the phone before returning',()=>{
  for(const {profile:site} of ranges)for(const variant of [0,1,2]){
    let count=0;
    for(let i=1;i<370;i++){
      const m = visitor(site,variant,i/370);
      if(!m.photo)continue;
      count++;
      assert.equal(m.sit,0);
      assert.equal(m.cycle,false);
      assert.ok(m.point.distanceTo(visitor(site,variant,(i-1)/370).point)<1e-6);
    }
    const seated=site==='qixing'&&variant!==1, cyclist=site==='hehuan'&&variant===2;
    assert.ok(seated||cyclist ? count===0 : count>8 && count<30);
  }
});

test('both bicycle lanes and turnarounds follow the rendered Wuling road',()=>{
  const island = ranges.find(i=>i.profile==='hehuan'), ground=terrainSampler(island);
  const road = summitRoad().getSpacedPoints(300);
  for(let i=0;i<=360;i++){
    const rider=visitor('hehuan',2,i/360);
    const x=rider.point.x-island.x, z=rider.point.z-island.z;
    assert.equal(rider.cycle,true);
    assert.ok(road.some(p=>Math.hypot(p.x-x,p.z-z)<.76));
    assert.ok(Math.abs(rider.point.y-ground(x,z)-.145)<.06);
  }
});
