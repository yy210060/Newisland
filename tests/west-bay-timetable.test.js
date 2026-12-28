import test from 'node:test';
import assert from 'node:assert/strict';
import {westTimetable} from '../src/west-bay-timetable.js';
import {westService,westPeriod} from '../src/west-bay-service.js';
import {stations,lap} from '../src/rail-data.js';

const at=(seconds,paused=false)=>westTimetable({...westService(seconds),seconds,paused});
test('B1 departures use the actual stop, direction and clock, including at the change of cab',()=>{
  assert.equal(westTimetable(null),null);
  assert.match(at(-1).next,/海風摩天輪，8 秒/);
  assert.match(at(7).next,/社區醫院，198 秒/);
  assert.match(at(7).current,/共學學校，抵達倒數 38 秒/);
  assert.match(at(205,true).next,/已暫停.*海風摩天輪，125 秒/);
  assert.equal(at(205-westPeriod).next,at(205).next);
  assert.deepEqual(at(-1).rows.map(row=>row.id).sort(),['0-3','1-0','1-3','2-0','2-3','3-0']);
  const arrival=stations.find(station=>station.island==='children').arrival+600*lap;
  assert.match(at(arrival-.5).transfer,/還有 1 秒/);
  assert.match(at(arrival+1).transfer,/列車停靠中/);
});
