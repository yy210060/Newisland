import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {makeScenePeople,weatherWear} from '../src/scene-people.js';
import {cityLife} from '../src/city-life.js';
test('a cold front overrides the season and a rainy or dark camera stows the sunhat',()=>{
  assert.equal(weatherWear({temp:32,night:true},12),null);
  assert.equal(weatherWear({season:'summer',rain:true},12),null);
  assert.equal(weatherWear({temp:14,season:'summer'},12),'scarf');
  assert.equal(weatherWear({temp:31,season:'winter'},13),'sun');
  const people=makeScenePeople();
  people.showDetails({intersectsSphere:()=>true},new Vector3(),true,'soochow');
  const version=season=>{
    people.update(0,true,null,{season});
    return people.group.getObjectByName('scene-tailoring').instanceMatrix.version;
  };
  const first=version('winter');
  assert.equal(first,version('winter'));
  assert(version('summer')>first);
});
test('open cafe awnings protect the public in summer and retract when service ends',()=>{
  const trade=cityLife(),cover=trade.group.getObjectByName('market-awning-1');
  const at=(hour,season)=>{
    trade.update(Date.UTC(2026,11,24)+(hour-8)*3600000,0,true,null,new Vector3(),1,false,0,season);
    return cover.scale.z;
  };
  assert(at(12,'summer')>at(12,'spring') && at(20,'summer')<.1);
});
