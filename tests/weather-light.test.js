import assert from 'node:assert/strict';
import test from 'node:test';
import { skyState } from '../src/sky-clock.js';
import { atmosphere } from '../src/atmosphere.js';
import { groundById } from '../src/islands.js';
import { cloudDrift, createWeatherLight } from '../src/weather-light.js';

const at = time => Date.parse('2026-11-25T'+time+':00+08:00');
const clear = {cloud:32, wind:12, windDirection:120};
const showers = {...clear,code:61};
function advance(light, time, weather=clear) {
  const now = at(time), state = skyState(now, weather), air = atmosphere(state,weather);
  light.sky(now,state,air,weather);
  return air;
}

test('dawn haze, late sun and moving ground shade follow Taipei time and the cloud bearing',()=>{
  const light = createWeatherLight();
  const dawn = advance(light,'06:12');
  assert.ok(cloudDrift.value.w > .04);
  const noon = advance(light,'12:00');
  assert.ok(dawn.fogRange < noon.fogRange && cloudDrift.value.w === 0);
  const target = groundById.get('soochow');
  light.frame(2,false,true,target);
  const shade = cloudDrift.value.clone();
  assert.ok(shade.z > 0 && shade.x < 0 && shade.y < 0);
  light.frame(8,true,true,target);
  assert.ok(shade.equals(cloudDrift.value));
  light.frame(9,false,true,target);
  assert.ok(cloudDrift.value.x < shade.x);
  assert.ok(advance(light,'17:52').ambient.g < noon.ambient.g);
  advance(light,'23:00');
  assert.equal(cloudDrift.value.z,0);
});

test('eaves run only close to wet canopies and the after-rain bow expires',()=>{
  const light = createWeatherLight(() => 0);
  const school = groundById.get('learning-island');
  const rain = light.group.getObjectByName('雨簷滴水');
  advance(light,'13:00',showers);
  light.frame(1,false,false,school);
  assert.equal(rain.visible,false);
  light.frame(2,false,true,school);
  assert.ok(rain.visible && rain.geometry.drawRange.count > 0);
  light.frame(3,true,true,school);
  assert.equal(rain.visible,false);
  light.frame(4,false,true,groundById.get('transitional-justice'));
  assert.equal(rain.visible,false);
  assert.equal(light.group.children.length,1);
  advance(light,'13:05');
  light.frame(5,false,true,school);
  const bow = light.group.getObjectByName('雨後海虹');
  assert.ok(bow.visible && bow.material.opacity > 0 && !rain.visible);
  advance(light,'13:18');
  assert.equal(bow.visible,false);
  advance(light,'20:00',showers);
  advance(light,'20:01');
  assert.equal(bow.visible,false);
});

test('a dry spell has only one chance to produce a bow and overcast skies suppress it',()=>{
  let attempts = 0;
  const light = createWeatherLight(()=>{ attempts++; return 1; });
  advance(light,'12:00',showers);
  advance(light,'12:10',{...clear,cloud:96});
  advance(light,'12:11');
  assert.equal(attempts,0);
  advance(light,'12:20',showers);
  advance(light,'12:21');
  advance(light,'12:22');
  assert.equal(attempts,1);
  assert.equal(light.group.children.length,1);
});
