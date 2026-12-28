import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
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
        if(s.stop===1)assert(s.a.z>26.4 && s.a.z<27.3);
        else assert(s.a.x>stop.x+1.85 && s.a.x<stop.x+3.90 && s.a.z>stop.z+.8);
      }
    }
  }
  const regular=westPassengers[0],later=westItinerary(regular,10);
  assert(regular.usesWheelchair && plans[0].busArrival<plans[0].walkingArrival);
  assert(later.walkingArrival<later.busArrival);
  assert(later.steps.some(s=>s.type==='walk' && outsideBay(s,s.a)));
  assert(!later.steps.some(s=>s.type==='ride'));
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

test('two B1 rotations keep the waiting bays and the shared door clear through the wrap',()=>{
  const table=westPassengerSchedule(),positions=westPassengers.map(()=>new Vector3());
  for(let t=-21;t<2*westPeriod+5;t+=.04){
    table.update(t);
    const active=table.plans.map((plan,i)=>westPassengerPosition(plan,t,positions[i]));
    for(let i=0;i<positions.length;i++)for(let j=0;j<i;j++){
      if(active[i]&&active[j])assert(positions[i].distanceToSquared(positions[j])>.64**2,
        'passengers '+i+' and '+j+' at second '+t);
    }
  }
});

test('transfers yield before the bend without crossing other commuters for the entire clock cycle',()=>{
  // B1 (266), lifts (12) and rail (161.5) repeat together after 102 runs.
  const table=westPassengerSchedule(),other=new Vector3();
  for(let i=0;i<102;i++){
    const start=i*westPeriod-20;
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
