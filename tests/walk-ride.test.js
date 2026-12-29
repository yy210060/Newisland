import {test} from 'node:test';
import assert from 'node:assert/strict';
import {stations,lap,dwell} from '../src/rail-data.js';
import {trainState} from '../src/rail-geometry.js';
import {platformStatus} from '../src/transit-stops.js';
import {calls,westPeriod} from '../src/west-bay-service.js';
import {westPosition} from '../src/west-bay-position.js';
import {planRide,rideState,continueRide,journey} from '../src/walk-ride.js';

const train=index=>({kind:'train',index});
const bus=index=>({kind:'bus',index});

test('the nine train calls agree with the rendered platform gates and train, including the long leg and lap seam',()=>{
  for(const cycle of [-lap,0,7*lap,123456*lap]) for(const [i,station] of stations.entries()) {
    const arrival=cycle+station.arrival, next=(i+1)%stations.length;
    const ride=planRide(train(i),arrival-1.1);
    assert.equal(ride.phase,'waiting');
    assert.equal(ride.remaining,2);
    assert.equal(ride.to,next);
    assert.equal(ride.depart,arrival+dwell);
    assert.equal(rideState(ride,ride.board-.001).phase,'waiting');
    assert.equal(rideState(ride,ride.board).phase,'boarding');
    assert.equal(planRide(train(i),ride.board+.1).phase,'boarding');
    assert.equal(trainState(ride.board).station,station);
    assert.equal(platformStatus(ride.board,station).aperture,1);
    assert.equal(rideState(ride,ride.depart).phase,'riding');
    const motion=trainState(ride.depart+.25);
    assert.ok(!motion.stopped);
    assert.equal(motion.next,stations[next]);
    assert.equal(rideState(ride,ride.arrive-.001).phase,'riding');
    assert.equal(rideState(ride,ride.arrive).phase,'arrived');
    assert.equal(trainState(ride.arrive).station,stations[next]);
    assert.equal(platformStatus(ride.arrive,stations[next]).aperture,1);
    const again=continueRide(ride,ride.arrive);
    assert.equal(again.from,next);
    assert.equal(again.phase,'boarding');
    assert.equal(again.board,ride.arrive);
    const late=planRide(train(i),ride.depart-.1);
    assert.equal(late.phase,'waiting');
    assert.equal(late.depart,ride.depart+lap);
  }
});

test('B1 uses the live doors, stops, schedule and turnarounds for both directions',()=>{
  for(const cycle of [-5*westPeriod,0,27*westPeriod]) for (const [i,call] of calls.entries()) {
    const at=cycle+call.arrive;
    const ride=planRide(bus(call.stop),at-.5);
    assert.equal(ride.from,call.stop);
    assert.equal(ride.to,call.next);
    assert.equal(ride.phase,'waiting');
    assert.equal(rideState(ride,ride.board).phase,'boarding');
    assert.equal(westPosition(ride.board).door,1);
    assert.equal(westPosition(ride.board).stop,call.stop);
    assert.equal(ride.depart,cycle+call.leave);
    assert.equal(planRide(bus(call.stop),ride.depart-1).phase,'boarding');
    const moving=westPosition(ride.depart+1);
    assert.ok(!moving.atStop);
    assert.equal(moving.toWheel,ride.terminal===3);
    assert.equal(moving.next,ride.to);
    const busAtStop=westPosition(ride.arrive);
    assert.equal(busAtStop.door,1);
    assert.equal(busAtStop.stop,call.next);
    const again=continueRide(ride,ride.arrive);
    assert.equal(again.from,call.next);
    assert.equal(again.to,calls[(i+1)%calls.length].next);
    assert.equal(again.phase,'boarding');
    assert.equal(again.board,ride.arrive);
    const late=planRide(bus(call.stop),ride.depart-.25,ride.terminal);
    assert.equal(late.phase,'waiting');
    assert.equal(late.depart,ride.depart+westPeriod);
  }
});

test('a shared B1 platform can reserve either direction and a delayed continuation retains it',()=>{
  const early=planRide(bus(1),0);
  const later=planRide(bus(1),0,0);
  assert.equal(early.phase,'boarding');
  assert.equal(early.to,2);
  assert.equal(later.phase,'waiting');
  assert.equal(later.to,0);
  const late=continueRide(early,later.board);
  assert.equal(late.phase,'waiting');
  assert.equal(late.terminal,3);
  assert.equal(late.to,3);
  assert.equal(planRide(bus(0),0,0),null);
  assert.equal(planRide(bus(3),0,3),null);
});

test('frozen seconds hold the exact phase, skips end at one stop and cancelled reservations stay cleared',()=>{
  const original=Object.freeze(planRide(train(0),8));
  assert.equal(original.phase,'waiting');
  assert.deepEqual(rideState(original,8),original);
  const atDoor=rideState(original,original.board);
  assert.deepEqual(rideState(atDoor,atDoor.seconds),atDoor);
  const moving=rideState(atDoor,original.depart+.75);
  assert.equal(moving.phase,'riding');
  assert.deepEqual(rideState(moving,moving.seconds),moving);
  const skipped=rideState(moving,moving.seconds+lap*12);
  assert.equal(skipped.phase,'arrived');
  assert.equal(skipped.to,1);
  assert.equal(skipped.remaining,0);
  assert.equal(rideState(skipped,8),skipped);
  for(const state of [original,atDoor,moving]){
    const still=rideState(state,state.seconds,true);
    assert.equal(still.phase,'arrived');
    assert.equal(still.to,1);
  }
  assert.equal(rideState(null,original.board),null);
  assert.equal(continueRide(null,original.arrive),null);
  assert.equal(planRide(train(10),0),null);
  assert.equal(planRide({kind:'bus',index:2},NaN),null);
  assert.equal(rideState(moving,NaN),moving);
});

test('a backwards epoch correction replans against the same direction without mutating the published schedule',()=>{
  const before=JSON.stringify([stations,calls]);
  const ride=planRide(bus(2),520,0);
  const corrected=rideState(ride,100);
  assert.deepEqual(corrected,planRide(bus(2),100,0));
  assert.equal(corrected.terminal,0);
  assert.equal(westPosition(corrected.board).stop,2);
  assert.equal(JSON.stringify([stations,calls]),before);
});

test('a train journey stays on board at intervening calls, through the lap seam and across a frame jump',()=>{
  const trip=journey(train(8),3,144);
  assert.equal(trip.expressSeconds,null);
  assert.equal(trip.state.phase,'waiting');
  assert.equal(trip.state.to,0);
  assert.equal(trip.state.destination,3);
  assert.equal(trip.step(146).phase,'boarding');
  assert.equal(trip.step(150).phase,'riding');
  const intermediate=trip.step(lap+.30);
  assert.equal(intermediate.phase,'boarding');
  assert.equal(intermediate.from,0);
  assert.equal(intermediate.to,1);
  const later=trip.step(lap+40);
  assert.equal(later.phase,'riding');
  assert.equal(later.from,2);
  assert.equal(later.to,3);
  assert.equal(later.remaining,23);
  assert.equal(trip.step(10*lap).phase,'arrived');
  assert.equal(trip.state.to,3);
  assert.equal(trip.step(144).phase,'arrived');
});

test('B1 journeys select the correct direction from every stop, including a bus at the wrong berth',()=>{
  for(const [origin,dest] of [[0,3],[3,0],[1,3],[2,0]]) {
    const trip=journey(bus(origin),dest,-90);
    const direction=Math.sign(dest-origin);
    for(let stop=origin;stop!==dest;stop+=direction) {
      const {board,depart,from,to}=trip.state;
      assert.equal(from,stop);
      assert.equal(to,stop+direction);
      assert.equal(trip.step(board).phase,'boarding');
      assert.equal(westPosition(board).stop,from);
      assert.equal(trip.step(depart+.2).phase,'riding');
      assert.equal(westPosition(depart+.2).next,to);
      assert.equal(trip.step(trip.state.arrive).phase,to===dest?'arrived':'boarding');
    }
  }
  assert.equal(journey(bus(1),0,0).state.phase,'waiting');
  assert.equal(journey(bus(1),null,0).state.to,2);
  assert.equal(journey(bus(1),1,0),null);
  assert.equal(journey(bus(3),4,0),null);
  assert.equal(journey(train(2),9,0),null);
  assert.equal(journey(train(1),-1,0),null);
});

test('skipWait shifts only this journey, then freezes, resumes and alights at the selected destination',()=>{
  const trip=journey(bus(2),0,44);
  const other=journey(bus(2),0,44);
  assert.equal(trip.expressSeconds,null);
  const entered=trip.skipWait(44.5);
  assert.equal(entered.phase,'boarding');
  assert.equal(trip.expressSeconds,entered.depart-1.5);
  assert.equal(westPosition(trip.expressSeconds).door,1);
  const local=trip.expressSeconds;
  assert.deepEqual(trip.step(44.5),entered);
  assert.deepEqual(trip.skipWait(44.5),entered);
  assert.equal(trip.expressSeconds,local);
  assert.equal(other.step(44.5).phase,'waiting');
  assert.equal(other.expressSeconds,null);
  assert.equal(trip.step(46.5).phase,'riding');
  assert.equal(trip.expressSeconds,local+2);
  assert.equal(trip.step(-30).phase,'riding');
  assert.equal(trip.expressSeconds,local+2);
  assert.equal(trip.step(-29).seconds,local+3);
  const done=trip.step(750);
  assert.equal(done.phase,'arrived');
  assert.equal(done.to,0);
  assert.equal(trip.expressSeconds,done.arrive);
  assert.equal(westPosition(done.seconds).stop,0);
});

test('real-time rides recover from a clock correction and instant travel finishes all selected legs',()=>{
  const trip=journey(train(1),6,5000);
  assert.deepEqual(trip.step(-30),journey(train(1),6,-30).state);
  const current=trip.step(25);
  assert.equal(current.phase,'riding');
  assert.equal(trip.skipWait(25).phase,'riding');
  assert.equal(trip.expressSeconds,null);
  const arrived=trip.step(25,true);
  assert.equal(arrived.phase,'arrived');
  assert.equal(arrived.to,6);
  assert.equal(arrived.remaining,0);
  assert.equal(journey(bus(0),3,102).step(102,true).to,3);
});

test('a stale skip action cannot rebook a passenger and an instant express arrival parks the private train at the destination',()=>{
  const trip=journey(train(0),2,5);
  const boarded=trip.skipWait(5);
  assert.equal(boarded.phase,'boarding');
  assert.equal(trip.skipWait(-500),boarded);
  assert.equal(trainState(trip.expressSeconds).station,stations[0]);
  const done=trip.step(5,true);
  assert.equal(done.phase,'arrived');
  assert.equal(done.to,2);
  assert.equal(trip.expressSeconds,done.arrive);
  assert.equal(trainState(done.seconds).station,stations[2]);
});
