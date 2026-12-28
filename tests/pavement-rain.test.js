import test from 'node:test';
import assert from 'node:assert/strict';
import {Color} from 'three';
import {pavementRain,showPavementDetails} from '../src/streets.js';

test('ripples stop with the rain, puddles recede before the last damp sheen and previews stay isolated',()=>{
  const weather={wet:true,horizon:new Color(),zenith:new Color()};
  const sample=(age,preview=false)=>showPavementDetails(1,false,weather,age,preview,17.45);
  assert.equal(sample(0),1);
  assert.deepEqual(pavementRain.value.toArray(),[17.45,1,1]);
  weather.wet=false;
  assert.equal(sample(0),1);
  assert.deepEqual(pavementRain.value.toArray(),[0,0,1]);
  assert.equal(sample(60000),.5);
  assert(pavementRain.value.z>0&&pavementRain.value.z<.5);
  weather.wet=true;
  assert.equal(sample(90000,true),1);
  weather.wet=false;
  assert(sample(102000)>0);
  assert.deepEqual(pavementRain.value.toArray(),[0,0,0]);
  assert.equal(sample(120000),0);
});

test('reduced motion and distant views keep the wet material still, and interiors stay dry',()=>{
  const air={wet:true,horizon:new Color(),zenith:new Color()};
  for(const t of [0,12.123,701.9]){
    for(const [amount,still] of [[1,true],[0,false]]){
      assert.equal(showPavementDetails(amount,false,air,20,false,t,still),1);
      assert.deepEqual(pavementRain.value.toArray(),[0,0,1]);
    }
    assert.equal(showPavementDetails(1,true,air,20,false,t,false),0);
    assert.deepEqual(pavementRain.value.toArray(),[0,0,0]);
  }
});
