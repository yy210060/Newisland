import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Vector3} from 'three';
import {createWeatherLight} from '../src/weather-light.js';
import {createSeasonalEvents} from '../src/seasonal-events.js';
import {updateLandSeason,landSeason} from '../src/land-seasons.js';
import {skyState} from '../src/sky-clock.js';
import {atmosphere} from '../src/atmosphere.js';
import {createOcean} from '../src/ocean.js';
import {groundById,ranges} from '../src/islands.js';
import {makeLandmarks} from '../src/models.js';

const noon=Date.parse('2027-06-11T12:00:00+08:00');
const clear={cloud:5,wind:7};
const air=(ms,s)=>atmosphere(skyState(ms,clear),clear,s);

test('a photo can switch seasons repeatedly on one date and return to local time',()=>{
  const events=createSeasonalEvents();
  const names=['春季花展','夏日風箏','秋收市集','冬季燈節'];
  try{
    const choices=['spring','summer','autumn','winter'];
    for(const [i,s] of choices.entries()){
      assert.equal(updateLandSeason(noon,s),s);
      assert.deepEqual([...landSeason.value],choices.map(key=>+(key===s)));
      events.update(noon,false,s);
      assert.equal(events.group.name,names[i]);
    }
    events.update(noon,false,'auto');
    assert.equal(events.group.name,names[1]);
    assert.equal(updateLandSeason(noon,'invalid'),'summer');
    assert.equal(updateLandSeason(noon,'winter'),'winter');
    assert.equal(updateLandSeason(noon),'summer');
    assert.equal(updateLandSeason(Date.parse('2027-08-31T16:00:00Z'),'auto'),'autumn');
  }finally{updateLandSeason();}
});

test('summer, autumn dusk and winter are distinct without adding waves or brightening the night sea',()=>{
  const sunset=Date.parse('2027-06-11T17:48:00+08:00');
  const night=Date.parse('2027-06-11T22:00:00+08:00');
  assert.ok(air(noon,'summer').intensity>air(noon,'spring').intensity);
  assert.ok(air(sunset,'autumn').warmth>air(sunset,'spring').warmth);
  assert.ok(air(noon,'winter').ambient.r<air(noon,'spring').ambient.r);
  const water=createOcean(),direction=new Vector3(1,.6,.1);
  function palette(ms,s){
    const sky=air(ms,s);
    water.sky(skyState(ms,clear),direction,sky.horizon,sky);
    return water.mesh.material.uniforms.waterShelf.value.clone();
  }
  assert.ok(palette(noon,'summer').g>palette(noon,'spring').g);
  assert.ok(palette(night,'summer').equals(palette(night,'spring')));
});

test('the four highlands share one mobile-limited winter fog bank, clear on exit or reduced motion',()=>{
  const w=createWeatherLight(()=>1,new Group());
  const sky=s=>w.sky(noon,skyState(noon,clear),air(noon,s),clear);
  sky('winter');
  const bank=()=>w.group.getObjectByName('winter-ridge-mist');
  for(const r of ranges){
    w.frame(4,false,true,r,true);
    assert.ok(bank().visible);
    assert.equal(bank().count,3);
    const saved=bank().instanceMatrix.array.slice();
    w.frame(8,false,true,r,false);
    assert.equal(bank().count,5);
    assert.notDeepEqual(saved,bank().instanceMatrix.array);
    assert.ok(bank().instanceMatrix.array.every(Number.isFinite));
    w.frame(2,true,true,r,false);
    assert.ok(!bank().visible);
  }
  assert.equal(w.group.children.filter(c=>c===bank()).length,1);
  w.frame(2,false,false,ranges[0]);
  assert.ok(!bank().visible);
  sky('summer');
  w.frame(2,false,true,ranges[0]);
  assert.ok(!bank().visible);
});

test('spring petals, autumn leaves and campus eaves follow the active preview and mobile budget',()=>{
  const landmarks=makeLandmarks(()=>{});
  landmarks.updateMatrixWorld(true);
  const w=createWeatherLight(()=>1,landmarks),campus=groundById.get('soochow');
  const render=(s,rain=false,compact=false)=>{
    const weather=rain?{code:63,rain:3}:clear;
    const state=skyState(noon,weather);
    w.sky(noon,state,atmosphere(state,weather,s),weather,true);
    w.frame(4,false,true,campus,compact);
  };
  render('spring',false,true);
  const petals=w.group.getObjectByName('spring-petals');
  assert.ok(petals.visible&&petals.count<=12);
  assert.ok(petals.instanceMatrix.array.every(Number.isFinite));
  render('autumn');
  assert.ok(!petals.visible);
  assert.ok(w.group.getObjectByName('autumn-leaves').visible);
  render('winter',true);
  const rain=w.group.getObjectByName('雨簷滴水');
  assert.ok(rain.visible);
  const total=rain.geometry.drawRange.count;
  render('winter',true,true);
  assert.equal(rain.geometry.drawRange.count,total/2);
  render('summer');
  assert.ok(!rain.visible);
});
