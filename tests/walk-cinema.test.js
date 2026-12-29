import test from 'node:test';
import assert from 'node:assert/strict';
import {cinemaDoor,byCinema} from '../src/walk-cinema.js';
import {createWalkGround} from '../src/walk-ground.js';
import {streetTrails} from '../src/street-walk.js';

test('the cinema aisle joins the street, clears both steps and stops short of the screen',()=>{
  const ground=createWalkGround(streetTrails());
  const {x,z,y,area}=cinemaDoor;
  let last=y;
  for(let i=0;i<=40;i++){
    const p=ground.sample(x,z-i*.05,last,area);
    assert.equal(p?.area,area,'step '+i);
    assert.ok(Math.abs(p.y-last)<.21);
    assert.ok(byCinema({x,z:z-i*.05,y:p.y},area));
    last=p.y;
  }
  assert.equal(ground.sample(x,z-2.33,last,area),null);
  assert.equal(ground.sample(x+.53,z-1.63,last,area),null);
});
