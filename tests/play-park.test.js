import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3} from 'three';
import {makePark,parkBlocked,trackPoint,pitchX,courts,courtX} from '../src/play/park.js';

test('a single 26 by 32 deck carries three courts, two goals, six running lanes and an unobstructed north entrance',()=>{
  const park=makePark(),bounds=new Box3().setFromObject(park);
  assert.deepEqual([bounds.min.x,bounds.max.x,bounds.min.z,bounds.max.z],[-13,13,-16,16]);
  assert.ok(park.children.length<=12);
  for(const s of [-1,1])assert.ok(park.getObjectByName('goal-net-'+s));
  for(const id of ['badminton','volleyball'])assert.ok(park.getObjectByName('sports-net-'+id));
  for(let z=-16;z<=16;z+=.05)assert.ok(!parkBlocked(0,z));
  assert.ok(!parkBlocked(3.31,-14.6)&&parkBlocked(3.31,-15.62));
  assert.ok(!parkBlocked(pitchX,0)&&parkBlocked(pitchX,9));
  assert.ok(parkBlocked(courtX,courts.volleyball));
  for(let lane=0;lane<6;lane++){
    let p=trackPoint(lane,0);
    for(let i=1;i<=1000;i++){
      const at=trackPoint(lane,i/10);
      assert.ok(!parkBlocked(at.x,at.z));
      assert.ok(Math.hypot(p.x-at.x,p.z-at.z)<.08);
      p=at;
    }
    assert.deepEqual(p,trackPoint(lane,0));
  }
});
