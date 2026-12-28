import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Vector3 } from 'three';
import { ridePlan, ridePosition, steerBike } from '../src/bridge-rides.js';
import { makeMotorcycle } from '../src/motorcycle.js';
import { bayCount, crossings } from '../src/road-life.js';
import { deckPoint, makeScooterBridge } from '../src/scooter-bridge.js';

const styles = ['scooter','classic','sport'];
test('M1 front axles steer into both types of turn without wobbling as tyres roll',()=>{
  const plan = ridePlan('villa','tower',72,5);
  for(const style of styles) {
    const bike = makeMotorcycle(style,'#328484');
    const [,rear,front] = bike.children, axis = new Vector3();
    const trip = {plan,delay:0}, turns = new Set();
    const step = .05, travel = step*plan.length/(plan.park-plan.board);
    for(let time=plan.board;time<plan.park;time+=step) {
      trip.lastTime = time;
      ridePosition(plan,time,bike.position,new Vector3());
      steerBike(bike,trip,time,step,travel,false);
      assert.equal(rear.rotation.y,0);
      assert.ok(Math.abs(front.rotation.y)<=.42);
      if (Math.abs(front.rotation.y)>.06) {
        turns.add(Math.sign(front.rotation.y));
        axis.set(1,0,0).applyQuaternion(front.quaternion);
        bike.userData.roll(travel);
        assert.ok(axis.distanceTo(new Vector3(1,0,0).applyQuaternion(front.quaternion))<1e-6);
        steerBike(bike,trip,time,step,0,false);
        assert.equal(front.rotation.y,0);
        steerBike(bike,trip,time,step,travel,true);
        assert.equal(front.rotation.y,0);
      }
    }
    assert.equal(turns.size,2);
  }
});

test('M1 always shows a running headlight, brightens its tail when stopped and leaves parked lamps off',()=>{
  const plan=ridePlan('tower','villa',72,3);
  for(const style of styles) {
    const bike=makeMotorcycle(style,'#257385');
    const parked=makeMotorcycle(style,'#257385',undefined,true);
    const {color,position}=bike.children[0].geometry.attributes;
    const trip={plan,delay:0,lastTime:(plan.board+plan.park)/2};
    ridePosition(plan,trip.lastTime,bike.position,new Vector3());
    const sample=travel=>{
      steerBike(bike,trip,6,.05,travel,false);
      let head=0,tail=0;
      for(let i=0;i<color.count;i++) {
        if(position.getZ(i)>.23) head=Math.max(head,color.getX(i));
        if(position.getZ(i)<-.37) tail=Math.max(tail,color.getX(i));
      }
      return {head,tail};
    };
    const moving=sample(.12), version=color.version;
    assert.ok(moving.head>1 && moving.tail>.65);
    assert.deepEqual(sample(.12),moving);
    assert.equal(color.version,version);
    const yielding=sample(0);
    assert.equal(yielding.head,moving.head);
    assert.ok(yielding.tail>moving.tail*2);
    assert.deepEqual(sample(.12),moving);
    assert.equal(parked.userData.signal,undefined);
    assert.ok(parked.children[0].geometry.attributes.color.array.every(x=>x<=1));
  }
});

test('M1 stop bars stay on between amber pulses and release immediately when the crossing clears',()=>{
  const {signals}=makeScooterBridge(), lights=signals.lamps;
  const people=new Map(), modes=new Map([['walker','ground']]);
  const lens=i=>{const c=new Color();lights.getColorAt(i,c);return c.getHexString();};
  for(const [i,{z}] of crossings.entries()) {
    const check=busy=>{
      for(const pole of [0,1]) {
        const base=4+2*bayCount+i*8+pole*4;
        assert.equal(lens(base),busy?'ff5745':'2c4047');
        for(const offset of [1,2,3])assert.equal(lens(base+offset),busy?'2c4047':'68ffd2');
      }
    };
    check(false);
    people.set('walker',deckPoint(z));
    signals.sense(0,false,people,modes);check(true);
    signals.sense(.65,false,people,modes);check(true);
    people.clear();
    signals.sense(.66,false,people,modes);check(false);
    people.set('walker',deckPoint(z));
    signals.sense(1,true,people,modes);check(true);
    const version=lights.instanceColor.version;
    signals.sense(1.6,true,people,modes);
    assert.equal(lights.instanceColor.version,version);
    people.clear();
    signals.sense(2,true,people,modes);check(false);
  }
});
