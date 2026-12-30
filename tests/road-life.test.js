import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Matrix4, Vector3 } from 'three';
import { ridePlan, ridePosition, steerBike } from '../src/bridge-rides.js';
import { residents } from '../src/citizens.js';
import { eligible } from '../src/garage.js';
import { makeMotorcycle } from '../src/motorcycle.js';
import { crossings } from '../src/road-life.js';
import { deckPoint, makeScooterBridge, parkingBay } from '../src/scooter-bridge.js';
import { createWalkers } from '../src/walkers.js';

const colorAt = (mesh,i) => {
  const c=new Color();
  mesh.getColorAt(i,c);
  return c.getHexString();
};

test('crossing beacons react to people in the marked zone and do not blink in reduced motion',()=>{
  const {signals}=makeScooterBridge();
  const positions=new Map(),modes=new Map([['a','ground']]);
  for(const [i,{z,slope}] of crossings.entries()){
    const p=deckPoint(z+slope*.7,.7);
    positions.set('a',p);
    signals.sense(1,false,positions,modes);
    for(const direction of [-1,1]){
      const before=deckPoint(z-direction*1.8,-direction*.46);
      const fwd=new Vector3(0,0,direction);
      assert.ok(signals.yieldToCrossing(before,fwd));
      assert.ok(!signals.yieldToCrossing(before,fwd.negate()));
    }
    assert.equal(colorAt(signals.lamps,2*i),'ffb926');
    assert.equal(colorAt(signals.lamps,2*i+1),'ffb926');
    signals.sense(1.6,false,positions,modes);
    assert.equal(colorAt(signals.lamps,2*i),'463d36');
    signals.sense(1.6,true,positions,modes);
    assert.equal(colorAt(signals.lamps,2*i),'ffb926');
    modes.set('a','motorcycle');
    signals.sense(1.7,true,positions,modes);
    assert.equal(colorAt(signals.lamps,2*i),'463d36');
    modes.set('a','ground');
    p.y+=.95;
    signals.sense(1.8,false,positions,modes);
    assert.equal(colorAt(signals.lamps,2*i),'463d36');
  }
});

test('each bay marker follows a real rider from parking to yielding and parking again',()=>{
  const {signals}=makeScooterBridge(), {lamps}=signals;
  const owners=residents.filter(eligible);
  for(const [slot] of owners.entries())for(const home of [false,true]){
    const matrix=new Matrix4(), i=4+slot+(home?owners.length:0);
    lamps.getMatrixAt(i,matrix);
    const p=new Vector3().setFromMatrixPosition(matrix), bay=parkingBay(home,slot).point;
    assert.ok(Math.abs(p.z-bay.z)<.001 && Math.abs(p.x-bay.x+.212)<.001);
    signals.park(slot,home);
    assert.equal(colorAt(lamps,i),'ffb926');
    signals.park(slot,null);
    assert.equal(colorAt(lamps,i),'4eae9c');
  }
  const epoch=Date.UTC(2026,11,22);
  const p=owners[0], plan=ridePlan(p.home,p.job.at,83,0);
  const crowd=new Map([['pedestrian',deckPoint(crossings[1].z)]]), modes=new Map([['pedestrian','ground']]);
  let waits=0;
  const walkers=createWalkers({},null,{
    ...signals, sense(seconds,reduced){ signals.sense(seconds,reduced,crowd,modes); },
    yieldToCrossing(point,forward){
      if (!signals.yieldToCrossing(point,forward)) return false;
      if(++waits===6)crowd.clear();
      return true;
    }
  });
  walkers.setLife({epoch,states:[{...p,phase:'commute-work',from:p.home,destination:p.job.at,startsAt:epoch,endsAt:epoch+90000}]});
  walkers.update(1,epoch+1000);
  assert.equal(colorAt(lamps,17),'ffb926');
  let previous,held=0;
  for(let t=plan.board+7.1;t<plan.park+6.9;t+=.1){
    walkers.update(t,epoch+t*1000);
    const point=walkers.lookup(p.id);
    if(previous){
      assert.ok(previous.distanceTo(point)<.40001);
      if(waits>0 && waits<=6 && previous.distanceTo(point)<.0001)held++;
    }
    previous=point.clone();
    assert.equal(colorAt(lamps,17),'4eae9c');
    assert.equal(colorAt(lamps,4),'4eae9c');
  }
  assert.equal(waits,6);
  assert.ok(held>=6);
  walkers.update(89,epoch+89000);
  assert.equal(colorAt(lamps,4),'ffb926');
});

test('three motorcycle designs signal on the turning side, stay upright when stopped, and keep three draw calls',()=>{
  const plan=ridePlan('villa','tower',72,5);
  const point=new Vector3(), previous=new Vector3(), next=new Vector3();
  for(const style of ['scooter','classic','sport']){
    const bike=makeMotorcycle(style,'#77c3cd');
    assert.equal(bike.children.length,3);
    const {color,position}=bike.children[0].geometry.attributes;
    for(const side of [-1,1,0]){
      bike.userData.signal(side);
      let front=0, rear=0;
      for(let i=0;i<color.count;i++)if(color.getX(i)>1){
        assert.equal(Math.sign(position.getX(i)),side);
        if(position.getZ(i)>0)front++;
        else rear++;
      }
      assert.equal(!!(front && rear),!!side);
    }
    const trip={plan,delay:0}, directions=new Set();
    let maxLean=0;
    for(let t=plan.board;t<plan.park;t+=.05){
      trip.lastTime=t;
      ridePosition(plan,t,point,next);
      bike.position.copy(point);
      steerBike(bike,trip,t,.05,point.distanceTo(previous),false);
      previous.copy(point);
      maxLean=Math.max(maxLean,Math.abs(trip.lean));
      directions.add(trip.side);
      assert.ok(bike.position.equals(point));
      assert.ok(Number.isFinite(bike.quaternion.w));
      if(Math.abs(point.z-14)<12)assert.equal(trip.side,0);
    }
    assert.deepEqual(directions,new Set([0,1,-1]));
    assert.ok(maxLean>.05 && maxLean<=.165);
    steerBike(bike,trip,90,.05,0,false);
    assert.equal(trip.lean,0);
    steerBike(bike,trip,91,.05,.14,true);
    assert.equal(trip.lean,0);
  }
});

test('an occupied crosswalk causes gradual braking before the stop line, in both directions',()=>{
  const {signals}=makeScooterBridge();
  const crowd=new Map(),modes=new Map([['pedestrian','ground']]);
  for(const {z,slope} of crossings)for(const dir of [-1,1]){
    crowd.set('pedestrian',deckPoint(z));
    signals.sense(1,true,crowd,modes);
    const forward=new Vector3(0,0,dir),x=-dir*.46;
    const point=distance=>deckPoint(z+slope*x-dir*distance,x);
    const brake=d=>signals.crossingBrake(point(d),forward);
    assert.equal(brake(4.7),0);
    assert.ok(brake(3.8)>0 && brake(3.8)<brake(2.9) && brake(2.9)<brake(2.3));
    assert.ok(!signals.yieldToCrossing(point(2.3),forward));
    assert.ok(signals.yieldToCrossing(point(1.75),forward));
    crowd.clear();
    signals.sense(2,true,crowd,modes);
    assert.equal(brake(2.3),0);
    assert.equal(signals.yieldToCrossing(point(1.75),forward),false);
  }
});

test('a visitor on the outer stripe of either widened crossing triggers both approaches',()=>{
  const {signals}=makeScooterBridge();
  for(const {z,half} of crossings){
    const visitor={feet:deckPoint(z+half-.02)};
    for(const onBoard of [false,true]){
      visitor.onBoard=onBoard;
      signals.sense(1,true,new Map(),new Map(),visitor);
      for(const sign of [-1,1]){
        assert.equal(signals.yieldToCrossing(deckPoint(z-1.9*sign),new Vector3(0,0,sign)),!onBoard);
      }
    }
  }
});
