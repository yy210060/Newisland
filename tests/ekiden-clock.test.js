import test from 'node:test';
import assert from 'node:assert/strict';
import {raceDay,races,legAt,standings,teams} from '../src/ekiden-clock.js';
test('only the three event days exist, including across UTC midnight and the final cut-off',()=>{
  for(const [i,r] of races.entries()){
    const date=Date.parse('2027-01-0'+(i+1)+'T00:00:00+08:00');
    assert.equal(raceDay(date),i+1);
    assert.equal(raceDay(date-1),i);
    assert.equal(raceDay(r.midnight-1),i+1);
    assert.equal(r.start,date+(i?420:495)*60000);
    assert.equal(r.finish,date+(i?750:770)*60000);
  }
  assert.equal(raceDay(races[2].midnight),0);
  assert.equal(raceDay(Date.UTC(2028,0,2)),0);
});
test('all visitors get the same split from wall time and six distinct finishes',()=>{
  for(const r of races){
    assert.equal(r.splits[0].length,r.id===1?8:6);
    assert.equal(r.splits[0].at(-1),r.finish);
    assert.equal(new Set(r.splits.map(t=>t.at(-1))).size,teams.length);
    for(const schedule of r.splits){
      assert.equal(schedule[0],r.start);
      schedule.slice(1,-1).forEach((time,i)=>{
        assert.equal(legAt(schedule,time-1),i);
        assert.equal(legAt(schedule,time),i+1);
      });
    }
    assert.equal(standings(r,r.finish)[0].progress,r.splits[0].length-1);
    assert.equal(standings(r,r.finish).filter(row=>row.finish<=r.finish).length,1);
  }
});
