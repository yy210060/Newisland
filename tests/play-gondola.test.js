import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {rideWheel} from '../src/play/gondola.js';

test('observation wheel follows the live cabin, supports two views and finishes one circuit',()=>{
  const actors=[],wheel=new Group(),camera=new PerspectiveCamera(),focus=new Vector3();
  const transit={seconds:1,moving:new Map([['wheel',wheel]]),wheelDoor:()=>({index:3,lap:20}),
    wheelCar(i){assert.equal(i,3);return new Vector3(1+this.seconds,4,7);}};
  let end=0;
  const ride=rideWheel({transit,actor:(i,...data)=>actors[i]=data,status(){},finish(){end++;}});
  transit.seconds=6;ride.step(.01,{a:true});
  assert.equal(actors[0][0],7);
  assert.equal(actors[1][4],'sit');
  ride.aim(camera,focus,.45,true);
  assert.ok(camera.position.distanceTo(focus)>5);
  const before=actors[0][2];
  ride.step(.02,{b:true});ride.aim(camera,focus,1.7,false);
  assert.ok(camera.position.distanceTo(focus)>1&&before!==actors[0][2]);
  for(let i=0;i<1200;i++)ride.step(.02);
  assert.equal(end,1);
  assert.equal(transit.seconds,6);
});
