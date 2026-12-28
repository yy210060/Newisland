import test from 'node:test';
import assert from 'node:assert/strict';
import {westTimetable} from '../src/west-bay-timetable.js';
import {westService,westPeriod} from '../src/west-bay-service.js';
import {stations,lap} from '../src/rail-data.js';

const at=(seconds,paused=false)=>westTimetable({...westService(seconds),seconds,paused});
test('B1 departures use the actual stop, direction and clock, including at the change of cab',()=>{
  assert.equal(westTimetable(null),null);
  assert.match(at(-1).next,/海風摩天輪，11 秒/);
  assert.match(at(10).next,/社區醫院，203 秒/);
  assert.match(at(10).current,/共學學校，抵達倒數 36 秒/);
  assert.match(at(213,true).next,/已暫停.*海風摩天輪，120 秒/);
  assert.equal(at(213-westPeriod).next,at(213).next);
  assert.deepEqual(at(-1).rows.map(row=>row.id).sort(),['0-3','1-0','1-3','2-0','2-3','3-0']);
  const arrival=stations.find(station=>station.island==='children').arrival+600*lap;
  assert.match(at(arrival-.5).transfer,/還有 1 秒/);
  assert.match(at(arrival+1).transfer,/列車停靠中/);
});
