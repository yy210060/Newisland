import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {course} from '../src/ekiden-course.js';
import {races} from '../src/ekiden-clock.js';
import * as hill from '../src/ekiden-hill.js';
import {groundById} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';

test('January routes join real pavement, never approach the memorial, and reverse at the lake',()=>{
  const [ny,out,back]=races.map(r=>course(r,hill));
  assert.equal(ny.roads.length,7);
  assert.deepEqual(ny.roads[0][0],ny.roads.at(-1).at(-1));
  assert.deepEqual(out.stops,back.stops.slice().reverse());
  assert.equal(back.roads.length,5);
  for(const c of [ny,out,back])c.roads.forEach((road,i)=>{
    if(i)assert.deepEqual(c.roads[i-1].at(-1),road[0]);
    for(const [j,p] of road.entries()){
      if(j)assert.ok(Math.abs(p.y-road[j-1].y)<.65);
      const m=groundById.get(memorialId);
      assert.ok(Math.hypot(p.x-m.x,p.z-m.z)>m.radius+6);
    }
  });
});
test('all legs run continuously across circuits, exchanges and time zones',()=>{
  const v=new Vector3(),w=new Vector3();
  for(const race of races){
    const c=course(race,hill);
    for(const [team,times] of race.splits.entries()){
      for(const [i,t] of times.entries()){
        if(i&&i<times.length-1){
          c.position(team,t,v);c.position(team,t-1,w);
          assert.ok(v.distanceTo(w)<.03);
          assert.ok(v.distanceTo(c.roads[i][0])<.001);
        }
      }
      for(let t=race.start;t<=times.at(-1);t+=1481){
        const dir=c.position(team,t,v);
        c.position(team,t+125,w);
        assert.ok(Number.isFinite(dir)&&v.distanceTo(w)<1.45&&v.y>.5,'day '+race.id+' '+team+' '+t+' '+v.distanceTo(w));
      }
    }
  }
});
