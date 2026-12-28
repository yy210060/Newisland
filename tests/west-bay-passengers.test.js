import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {lap,trainState} from '../src/rail-geometry.js';
import {passengers,passengerPosition} from '../src/passengers.js';
import {westPosition} from '../src/west-bay-position.js';
import {calls,westPeriod} from '../src/west-bay-service.js';
import {deckY,stops} from '../src/west-bay.js';
import {westPassengers,westItinerary,westPassengerPosition,westPassengerSchedule,
  westLiftY,outsideBay} from '../src/west-bay-passengers.js';

const point=new Vector3();
const plans=westPassengers.map(p=>westItinerary(p));
const trainQueue=passengers.filter(p=>p.station?.island==='children');

test('B1 compares arrival including the wait; missing the bus can favour the north footbridge',()=>{
  for(const plan of plans){
    assert.equal(plan.steps.some(s=>s.type==='ride'),plan.busArrival<plan.walkingArrival);
    for(const [i,s] of plan.steps.entries()){
      assert(s.start<s.end);
      if(i && s.type!=='ride'){
        assert.equal(plan.steps[i-1].end,s.start);
        assert(s.a.distanceTo(plan.steps[i-1].b)<1e-6);
      }
      if(s.type==='wait'){
        assert(!outsideBay(s,s.a));
        assert.equal(s.a.y,deckY);
        const stop=stops[s.stop];
        if(s.stop===1)assert(s.a.z>stop.z+2.4 && s.a.z<stop.z+3.3);
        else assert(s.a.x>stop.x+1.85 && s.a.x<stop.x+3.90 && s.a.z>stop.z+.8);
      }
    }
  }
  const regular=westPassengers[0],later=westItinerary(regular,10);
  assert(regular.usesWheelchair && plans[0].busArrival<plans[0].walkingArrival);
  assert(later.walkingArrival<later.busArrival);
  assert(later.steps.some(s=>s.type==='walk' && outsideBay(s,s.a)));
  assert(!later.steps.some(s=>s.type==='ride'));
  assert.equal(later.busDeparture,undefined);
});

test('only open doors allow boarding; every outbound and inbound leg has a concealed rider',()=>{
  const used=new Set();
  for(const trip of plans)for(const s of trip.steps){
    if(s.type==='board' || s.type==='alight'){
      for(const t of [s.start,s.end-.0001]){
        const bus=westPosition(t);
        assert.equal(bus.door,1);
        assert.equal(bus.stop,s.stop);
        assert.equal(westPassengerPosition(trip,t,point).type,s.type);
        assert.equal(point.y,deckY);
      }
    }
    if(s.type==='ride'){
      for(let t=s.start;t<s.end;t+=.1){
        assert.equal(westPassengerPosition(trip,t,point),undefined);
        const bus=westPosition(t);
        if(!bus.atStop)used.add(bus.index);
      }
    }
  }
  assert.equal(used.size,calls.length);
});

test('both lifts carry the transfer at the car floor and leave time for step-free entry and exit',()=>{
  for(const t of plans.slice(0,2)){
    const lifts=t.steps.filter(s=>s.type==='lift');
    assert.deepEqual(lifts.map(s=>s.low),[deckY,trainQueue[0].landing.y]);
    for(const step of lifts){
      const i=t.steps.indexOf(step),enter=t.steps[i-1],exit=t.steps[i+1];
      assert(enter.end-enter.start>=1 && exit.end-exit.start>=1);
      for(let time=enter.start;time<exit.end;time+=.04){
        westPassengerPosition(t,time,point);
        assert(Math.abs(point.y-westLiftY(time,step.low))<1e-6);
      }
    }
  }
});

test('all B1 lift phases keep the waiting bays and the shared door clear through the wrap',()=>{
  const table=westPassengerSchedule(),positions=westPassengers.map(()=>new Vector3());
  const first=westPassengers[0].depart;
  for(let t=first-1;t<first+12*westPeriod+1;t+=.04){
    table.update(t);
    const active=table.plans.map((plan,i)=>westPassengerPosition(plan,t,positions[i]));
    for(let i=0;i<positions.length;i++)for(let j=0;j<i;j++){
      if(active[i]&&active[j])assert(positions[i].distanceToSquared(positions[j])>.64**2,
        'passengers '+i+' and '+j+' at second '+t);
    }
  }
});

test('transfers keep the station bend clear for the entire clock cycle',()=>{
  // 12 runs cover all lift phases. Exercise more than eight full cycles.
  const table=westPassengerSchedule(),other=new Vector3();
  for(let i=0;i<102;i++){
    const start=i*westPeriod+westPassengers[0].depart;
    table.update(start);
    const plan=table.plans[i%2],arrival=plan.railArrival;
    assert.equal(plan.start,start);
    assert(plan.end-start<2*westPeriod);
    assert(table.replaces(trainQueue[0],arrival));
    assert(!table.replaces(trainQueue[1],arrival));
    const exit=plan.steps.find(s=>s.type==='lift-exit' && s.b.y===trainQueue[0].landing.y);
    for(let t=exit.start;t<plan.end;t+=.05){
      if(!westPassengerPosition(plan,t,point))continue;
      for(const post of trainQueue){
        if(!table.replaces(post,t)&&passengerPosition(post,t,null,other,false)){
          assert(point.distanceToSquared(other)>.64**2,'platform conflict at '+t);
        }
      }
    }
    assert.equal(westPassengerPosition(plan,arrival+.75,point).type,'rail-board');
    assert(!westPassengerPosition(plan,arrival+1.7,point));
  }
});

test('hospital departures connect to alternate trains within 21s on the platform, including late seeks',()=>{
  assert.equal(westPeriod,2*lap);
  const table=westPassengerSchedule();
  const waits=[];
  for(const cycle of [-2,-1,...Array.from({length:12},(_,i)=>i),100000]){
    const base=cycle*westPeriod;
    const slot=Math.abs(cycle%2);
    const departure=base+calls[0].leave;
    table.update(departure);
    const trip=table.plans[slot];
    assert.equal(trip.busDeparture,departure);
    assert.equal(trip.railArrival,trainQueue[0].station.arrival+base);
    const waiting=trip.steps.filter(s=>s.type==='lift-wait');
    assert.equal(waiting.length,2);
    for(const s of waiting)assert.ok(s.end-s.start<=12);
    const platform=trip.steps.find(s=>s.type==='rail-wait');
    const wait=platform.end-platform.start;
    assert.ok(wait>=9 && wait<21,'platform wait '+wait);
    if(cycle>=0 && cycle<12)waits.push(wait);
    const train=trainState(platform.end);
    assert.ok(train.stopped && train.station===trainQueue[0].station);
    assert.ok(trainState(trip.end).stopped);
    // Taking a direct seek into boarding must preserve both the plan and the queue slot.
    table.update(platform.end);
    assert.equal(table.plans[slot],trip);
    assert.ok(table.replaces(trainQueue[0],platform.end));
    assert.ok(!table.replaces(trainQueue[0],platform.end+lap));
  }
  assert.ok(waits.reduce((a,b)=>a+b,0)/waits.length<16);
});

test('only one school passenger reserves a particular outbound departure',()=>{
  const table=westPassengerSchedule();
  for(const cycle of [-1,0,1,300]){
    const departure=calls[2].leave+westPeriod*cycle;
    table.update(departure-1);
    const matching=table.plans.filter(plan=>plan.busDeparture===departure);
    assert.equal(matching.length,1);
    const ride=matching[0].steps.find(s=>s.type==='ride');
    assert.equal(ride.from,2);
    assert.equal(ride.to,3);
    assert.equal(ride.start,departure-1);
  }
});
