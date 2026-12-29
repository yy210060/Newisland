import test from 'node:test';
import assert from 'node:assert/strict';
import {westTimetable} from '../src/west-bay-timetable.js';
import {westService,westPeriod,westBand,westServiceWindow} from '../src/west-bay-service.js';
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

const taipei=(clock,day=28)=>Date.parse('2026-12-'+day+'T'+clock+'+08:00');
test('peak and night service follow Taipei time, even when the map is paused on the last day bus',()=>{
  for(const [time,mode] of [['05:59','night'],['06:00','day'],['07:00','morning'],['09:00','day'],
    ['17:00','evening'],['19:00','day'],['21:59','day'],['22:00','night']]){
    assert.equal(westBand(taipei(time)),mode);
  }
  const bus={...westService(0),seconds:0,paused:true};
  const last=westTimetable(bus,taipei('21:59:30'));
  assert.match(last.service.status,/21:59:37.*日班末班/);
  assert.match(last.next,/暫停/);
  assert.match(last.transfer,/22:00:49 抵達/);
  assert.deepEqual(westTimetable(bus,taipei('21:59:30')),last);
  assert.match(westTimetable(bus,taipei('21:59:53')).service.status,/22:00:00.*夜班首班/);
  assert.match(westTimetable(bus,taipei('16:59:54')).service.status,/17:00:01.*晚尖峰/);
  assert.equal(westTimetable(bus,null).service,null);
});

test('both West Bay signs advertise real simulated departures across midnight without resetting the bus',()=>{
  const epoch=taipei('15:29:08.455');
  const routesAt=now=>westServiceWindow((now-epoch)/1000,now).routes;
  const day=routesAt(taipei('21:57'));
  const overnight=routesAt(taipei('05:59',29));
  for(const [index,{terminal,last,night,morning}] of day.entries()){
    assert.equal(overnight[index].night,night);
    assert.equal(overnight[index].morning,morning);
    assert.ok(last<taipei('22:00') && night>=taipei('22:00'));
    assert.equal(night-last,westPeriod*1000);
    assert.ok(morning>=taipei('06:00',29) && morning-westPeriod*1000<taipei('06:00',29));
    for(const departure of [last,night,morning]){
      const seconds=(departure-epoch)/1000;
      const bus=westService(seconds);
      assert.equal(bus.stop,1);
      assert.equal(bus.toWheel,terminal===3);
      assert.equal(bus.atStop,false);
      assert.equal(westService(seconds-.001).atStop,true);
      assert.equal(routesAt(departure-1)[index].next,departure);
      assert.equal(routesAt(departure)[index].next,departure+westPeriod*1000);
    }
  }
});
