import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {observatory as island,globeLanding,onObservatory} from '../src/observatory-site.js';
import {groundById,ranges} from '../src/islands.js';
import {railPoint} from '../src/rail-geometry.js';
import {flightPosition} from '../src/flight.js';
import {seaLanes} from '../src/offshore.js';
import {marineReaches} from '../src/marine-scenery.js';

test('the international exhibition clears shores, railway, aircraft, sea lanes and wildlife',()=>{
  const {x,z,radius:r}=island;
  for(const g of [...groundById.values(),...ranges])
    assert.ok(Math.hypot(x-g.x,z-g.z)>r+g.radius*Math.max(1,g.along)*1.15+2,g.id||g.profile);
  for(const lane of seaLanes)assert.ok(Math.abs(z-lane.z)>r+8);
  const point=new Vector3(),heading=new Vector3();
  for(let i=0;i<=500;i++){
    const t=i/500,rail=railPoint(t);
    assert.ok(Math.hypot(rail.x-x,rail.z-z)>r+6);
    flightPosition(t,false,point,heading);
    assert.ok(Math.hypot(point.x-x,point.z-z)>r+8);
    for(const [a,b] of marineReaches)
      assert.ok(Math.hypot(x-a[0]-(b[0]-a[0])*t,z-a[1]-(b[1]-a[1])*t)>r+6);
  }
});
test('the globe promenade is continuous and bounded by the quay and galleries',()=>{
  const {x,z}=island;
  assert.ok(onObservatory(globeLanding.x,globeLanding.z));
  for(let i=1;i<=10;i+=.1)assert.ok(onObservatory(x,z+i));
  for(let u=-8;u<=8;u+=.1)assert.ok(onObservatory(x+u,z+6));
  for(const [u,v] of [[0,0],[5.1,4],[-6,2],[0,11.4]])assert.ok(!onObservatory(x+u,z+v));
});

import {createWalkGround} from '../src/walk-ground.js';
import {streetTrails} from '../src/street-walk.js';
import {freeWalker} from '../src/free-walk.js';
import {createWalkCamera} from '../src/walk-camera.js';
test('a visit starts on dry land, reaches the compass and stops at the edge of the exhibition',()=>{
  const ground=createWalkGround(streetTrails());
  const walker=freeWalker(ground,createWalkCamera([]));
  walker.arrive(globeLanding);
  walker.held.add('forward');
  for(let i=0;i<150;i++)walker.step(.1);
  assert.equal(walker.area,island.id);
  assert.ok(walker.feet.z-island.z<1);
  assert.ok(onObservatory(walker.feet.x,walker.feet.z));
  walker.reset();
  assert.equal(walker.feet.z,globeLanding.z);
});
