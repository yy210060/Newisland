import test from 'node:test';
import assert from 'node:assert/strict';
import {residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import {residentDay} from '../src/travel-schedule.js';
import {ridgeBookings,ridgePlanner} from '../src/ridge-timetable.js';
import {westHomeTrip} from '../src/resident-west-bay.js';

const midnight=Date.parse('2026-12-28T00:00:00+08:00');
const epoch=midnight-234987012;

test('all 50 residents can reach each of four mountains without taking a ferry, flight, bus or work slot',()=>{
  const seen=new Map(residents.map(p=>[p,new Set()]));
  const clock=ridgePlanner();
  const end=midnight+2*86400000;
  let previous=[];
  for(let now=midnight;now<end;now+=residentDay){
    const plans=clock(epoch,epoch,now);
    assert.equal(clock(epoch,epoch,now+1),plans);
    for(const b of previous.filter(b=>b.end>now))assert.ok(plans.some(a=>a.host===b.host&&a.start===b.start&&a.site===b.site));
    previous=plans;
    for(const b of plans){
      assert.ok(!plans.some(a=>a!==b&&a.site===b.site&&a.start<b.end&&b.start<a.end));
      assert.ok(b.hour>=5&&b.hour<22);
      if(b.start<now)continue;
      const state=residentPhase(b.host,b.index,epoch,b.start,epoch);
      assert.equal(state.phase,b.phase);
      assert.ok(b.end<=state.endsAt);
      if(westHomeTrip(b.host,state,epoch,epoch))continue;
      seen.get(b.host).add(b.site);
      if(b.friend){
        const other=residentPhase(b.friend,b.index+1,epoch,b.start,epoch);
        assert.equal(other.phase,'sleep');
        assert.equal(b.friend.home,b.host.home);
        assert.ok(b.end<=other.endsAt);
        seen.get(b.friend).add(b.site);
      }
    }
  }
  for(const [person,visited] of seen)assert.deepEqual([...visited].sort(),['hehuan','qixing','shamao','tashan'],person.id);
});

test('scenic reservations are stable across reload and clock resync; no rides without a clock',()=>{
  const clock=ridgePlanner();
  assert.deepEqual(clock(undefined,undefined,midnight),[]);
  for(const offset of [8,12,16,20]){
    const t=midnight+offset*3600000;
    for(const base of [epoch,epoch+8e4]){
      assert.deepEqual(clock(base,epoch,t),ridgeBookings(base,epoch,t+3000));
    }
  }
});
