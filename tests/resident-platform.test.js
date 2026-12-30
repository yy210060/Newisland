import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {residents} from '../src/citizens.js';
import {passengers} from '../src/passengers.js';
import {dwell, stations} from '../src/rail-data.js';
import {railPoint, stationAccess} from '../src/rail-geometry.js';
import {railItinerary,railPosition} from '../src/routes.js';
import {platformStatus} from '../src/transit-stops.js';
import {createWalkers} from '../src/walkers.js';

test('residents follow the open gate to the sill at all nine stations, including late boarding',()=>{
  for(const station of stations){
    const {platform,position}=stationAccess(station);
    const {threshold}=passengers.find(p=>p.station===station);
    const leg={station,path:[platform]};
    const arrival=station.arrival*1000;
    const sample=new Vector3();
    for(const [start,length,enter] of [[300,650,true],[2400,650,true],[300,700,false]]){
      const trip={out:leg,back:leg,arrive:arrival,board:enter?arrival+start:arrival-20000,
        depart:arrival+dwell*1000,disembark:enter?arrival+20000:arrival};
      const first=enter?platform:threshold,last=enter?threshold:platform;
      const prev=first.clone();
      for(let i=0;i<length;i+=5){
        const now=arrival+start+i;
        const result=railPosition(trip,now,position,sample);
        assert.ok(result.crossing && result.onboard);
        assert.equal(platformStatus(now/1000,station).aperture,1);
        assert.equal(sample.y,platform.y);
        assert.ok(sample.distanceTo(prev)<.012);
        prev.copy(sample);
      }
      assert.ok(sample.distanceTo(last)<.012);
    }
  }
});

test('the map shows the resident on both platforms and hides the entire ride between the thresholds',()=>{
  const epoch=Date.UTC(2026,11,2),person=residents[0];
  const state={...person,phase:'commute-home',from:person.hobby,destination:person.home,
    startsAt:epoch+20000,endsAt:epoch+220000};
  const trip=railItinerary(state,epoch,0,7);
  assert.ok(trip);
  const {board,disembark}=trip;
  let train=railPoint(trip.out.station.turn);
  const walkers=createWalkers({followPoint:()=>train});
  walkers.setLife({epoch,travelEpoch:epoch,states:[state]});
  for(const [time,inside] of [[board-1,false],[board,false],[board+649,false],
    [board+650,true],[trip.depart,true],[disembark,true],[disembark+299,true],
    [disembark+300,false],[disembark+999,false],[disembark+1001,false]]){
    if(time>=disembark)train=railPoint(trip.back.station.turn);
    walkers.update((time-epoch)/1000,time);
    assert.equal(walkers.passengers.includes(person.id),inside);
    assert.equal(walkers.mode(person.id)==='rail',inside);
    assert.equal(walkers.targets.find(t=>t.person===person).hidden,inside);
  }
});

test('two residents use opposite waiting marks, leave the gate free for arrivals and replace only their own extras',async()=>{
  const {reservedGate}=await import('../src/commuters.js');
  const {lap}=await import('../src/rail-data.js');
  const epoch=Date.UTC(2026,11,2),person=residents[0];
  const state={from:person.hobby,destination:person.home,startsAt:epoch+22500,endsAt:epoch+220000};
  const booked=new Map(),plan=()=>railItinerary(state,epoch,0,7,false,booked);
  const a=plan();
  booked.set(a.depart,1<<a.slot);
  const b=plan();
  assert.equal(a.depart,b.depart);
  assert.equal(a.out.station,b.out.station);
  assert.ok(b.board>=a.board+750);
  const arrival=a.depart-dwell*1000;
  assert.ok(a.board>=arrival+1000);
  assert.ok(b.board+750<=b.depart);
  const posts=passengers.filter(p=>p.station===a.out.station);
  const {position}=stationAccess(a.out.station);
  for(const trip of [a,b]){
    const post=posts[trip.slot],time=(arrival-1000-epoch)/1000;
    assert.equal(reservedGate(post,time,epoch,booked),trip===a);
    assert.equal(reservedGate(post,time+lap,epoch,booked),false);
    const waiting=railPosition(trip,arrival-1000,position,new Vector3());
    assert.ok(waiting.point.equals(post.wait));
    assert.ok(waiting.point.distanceTo(trip.out.path.at(-1))>1);
  }
  booked.set(a.depart,3);
  assert.notEqual(plan()?.depart,a.depart);
});
