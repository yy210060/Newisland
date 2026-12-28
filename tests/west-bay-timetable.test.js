import test from 'node:test';
import assert from 'node:assert/strict';
import {westTimetable} from '../src/west-bay-timetable.js';
import {westService,westPeriod} from '../src/west-bay-service.js';
import {stations,lap} from '../src/rail-data.js';

const at=(seconds,paused=false)=>westTimetable({...westService(seconds),seconds,paused});
test('B1 departures use the actual stop, direction and clock, including at the change of cab',()=>{
  assert.equal(westTimetable(null),null);
  assert.match(at(34).next,/海風摩天輪，11 秒/);
  assert.match(at(45).next,/社區醫院，176 秒/);
  assert.match(at(45).current,/共學學校，抵達倒數 33 秒/);
  assert.match(at(221,true).next,/已暫停.*海風摩天輪，90 秒/);
  assert.equal(at(221-westPeriod).next,at(221).next);
  assert.deepEqual(at(34).rows.map(row=>row.id).sort(),['0-3','1-0','1-3','2-0','2-3','3-0']);
  const arrival=stations.find(station=>station.island==='children').arrival+600*lap;
  assert.match(at(arrival-.5).transfer,/還有 1 秒/);
  assert.match(at(arrival+1).transfer,/列車停靠中/);
});
