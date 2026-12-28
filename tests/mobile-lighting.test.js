import test from 'node:test';
import assert from 'node:assert/strict';
import {lampSearch} from '../src/lamp-search.js';
import {makeStreetLights} from '../src/street-lights.js';
import {Vector3} from 'three';

test('night lighting selects the same four lamps across district and grid boundaries',()=>{
  const points=Array.from({length:900},(_,i)=>[(i%30-15)*5,0,((i/30|0)-15)*6]);
  const search=lampSearch(points);
  for(let i=-250;i<=250;i++){
    const x=i*.37,z=Math.sin(i)*82;
    const d=p=>Math.hypot(p[0]-x,p[2]-z);
    assert.deepEqual(search({x,z}),points.filter(p=>d(p)<19).sort((a,b)=>d(a)-d(b)).slice(0,4));
  }
});
test('phone skips only dark street lamps and restores the desktop light setup',()=>{
  const street=makeStreetLights([],[]), target=new Vector3(0,1,0);
  const bulbs=street.group.children.filter(c=>c.isPointLight);
  street.focus(target,false,false,true);
  assert.equal(bulbs.length,4);
  assert.ok(bulbs.every(b=>!b.visible&&b.intensity===0));
  street.focus(target,true,true,true);
  assert.ok(bulbs.some(b=>b.visible&&b.intensity>0));
  street.focus(target,false,false,false);
  assert.ok(bulbs.every(b=>b.visible&&b.intensity===0));
});
