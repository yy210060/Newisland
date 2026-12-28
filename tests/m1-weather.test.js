import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {makeMotorcycle} from '../src/motorcycle.js';
import {ridePlan} from '../src/bridge-rides.js';
import {createParking} from '../src/parking.js';
import {residentSchedule} from '../src/life-data.js';
import {eligible} from '../src/garage.js';
import {residents} from '../src/citizens.js';
test('only riders with a complete slower round trip leave in light rain',()=>{
  const epoch=Date.UTC(2026,11,2),lot=createParking(new Group());
  let count=0;
  for(const p of residents.filter(eligible)){
    const {phases}=residentSchedule(p);
    const record=lot.visit(p,{phase:'commute-work',startsAt:epoch+phases[1][0]},epoch,undefined,true,true);
    if(!record.item)continue;
    count++;
    assert(record.rainRide);
    const span=(phases[2][0]-phases[1][0])/1000-7;
    const dry=ridePlan(p.home,p.job.at,span,record.slot);
    const wet=ridePlan(p.home,p.job.at,span,record.slot,false,true);
    assert(wet.length/(wet.park-wet.board)*(1+wet.recovery)<=3.50001);
    assert(wet.park-wet.board>dry.park-dry.board);
  }
  assert(count>0);
});
test('rain capes leave the wheels free and come off with the rider when parked',()=>{
  const vertices=(model)=>model.children.reduce((n,m)=>n+m.geometry.attributes.position.count,0);
  for(const id of ['scooter','classic','sport']){
    const bike=(parked,wet)=>makeMotorcycle(id,'#a76143',undefined,parked,wet);
    assert(vertices(bike(false,true))>vertices(bike(false,false)));
    assert.equal(vertices(bike(true,true)),vertices(bike(true,false)));
    assert.equal(bike(false,true).children.length,3);
  }
});

import {Box3} from 'three';
import {parkingBay,bridgeHeads} from '../src/scooter-bridge.js';
test('touring equipment fits both visitor spaces and all 26 assigned bays',()=>{
  const box=new Box3();
  for(const type of ['scooter','classic','sport']){
    const bike=makeMotorcycle(type,'#99551a',undefined,true,false,true);
    bike.scale.setScalar(.71);
    for(const home of [true,false]) for(let i=0;i<14;i++){
      const {point,heading}=parkingBay(home,i);
      bike.rotation.y=heading;
      bike.position.copy(point);
      box.setFromObject(bike);
      assert(Math.max(box.max.x-point.x,point.x-box.min.x)<.295);
      const aisle=bridgeHeads[home?1:0].z;
      assert(Math.min(Math.abs(box.min.z-aisle),Math.abs(box.max.z-aisle))>.35);
      assert(Math.max(Math.abs(box.min.z-aisle),Math.abs(box.max.z-aisle))<1.14);
    }
  }
});
