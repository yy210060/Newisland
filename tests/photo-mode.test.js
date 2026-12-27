import test from 'node:test';
import assert from 'node:assert/strict';
import { exposure } from '../src/photo-light.js';
import { skyState } from '../src/sky-clock.js';
import { wetWeather } from '../src/weather.js';

const now = Date.parse('2026-12-26T18:10:00Z');
test('photo hour uses the Taipei date and the local forecast, without changing real weather',()=>{
  const forecast=Object.freeze({isDay:false,cloud:96,rain:8,code:61,sunrise:'2026-12-27T06:34',sunset:'2026-12-27T17:06'});
  const dusk=exposure(now,forecast,'dusk','clear');
  assert.equal(dusk.timestamp,Date.parse('2026-12-27T16:54:00+08:00'));
  assert.equal(wetWeather(dusk.data),false);
  const air=skyState(dusk.timestamp,dusk.data);
  assert(!air.night && air.twilight>.6);
  const current=exposure(now,forecast,'auto','auto');
  assert.deepEqual(current,{data:forecast,timestamp:now});
});
test('a missing forecast and a stale day flag allow all simulated light and weather choices',()=>{
  for(const time of ['dawn','noon','dusk','night']){
    for(const weather of ['clear','cloud','fog','rain']){
      for (const source of [undefined,{isDay:time==='night'}]){
        const {timestamp,data}=exposure(now,source,time,weather);
        assert.equal(skyState(timestamp,data).night,time==='night');
        assert.equal(wetWeather(data),weather==='rain');
      }
    }
  }
});
