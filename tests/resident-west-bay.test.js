import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import {originalResidents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import {westHomeTrip,westHomePosition} from '../src/resident-west-bay.js';
import {westPosition} from '../src/west-bay-position.js';
import {createWalkers} from '../src/walkers.js';
import {westPassengerPosition,westPassengerSchedule} from '../src/west-bay-passengers.js';

const epoch=Date.UTC(2026,11,2);
const read=(i,now)=>residentPhase(originalResidents[i],i,epoch,now,epoch);
function sample() {
  const trips=[];
  for(const [i,p] of originalResidents.entries()){
    if(!['school','court','lookout','garden'].includes(p.hobby))continue;
    for(let now=epoch;now<epoch+86400000;){
      const s=read(i,now);
      now=s.endsAt;
      if(s.phase!=='hobby')continue;
      const plan=westHomeTrip(p,s,epoch,epoch);
      if(plan)trips.push({i,p,plan});
    }
  }
  return trips;
}
const trips=sample();

test('B1 leisure departures respect the real doors, work, shopping, rest and reservations',()=>{
  assert.ok(trips.length>5 && trips.some(t=>t.p.usesWheelchair));
  const used=new Set();
  for(const {p,i,plan} of trips) {
    const {home,rest,route}=plan;
    assert.ok(!used.has(route.busDeparture));
    used.add(route.busDeparture);
    assert.ok(rest.endsAt-rest.startsAt>=18000);
    assert.equal(read(i,rest.endsAt-1).phase,'sleep');
    const ride=route.steps.find(s=>s.type==='ride');
    assert.ok(route.steps.some(s=>s.type==='wait'));
    for(const t of [ride.start,ride.end])assert.ok(westPosition(t).door>.99);
    for(const t of [home.startsAt,read(i,home.startsAt).endsAt,home.endsAt-1]){
      const snapshot=read(i,t);
      assert.equal(westHomeTrip(p,snapshot,epoch,epoch).route.busDeparture,route.busDeparture);
    }
    const point=new Vector3(),previous=new Vector3();
    for(let t=plan.start;t<plan.door;t+=.1) {
      westHomePosition(plan,t,null,point);
      if(t>plan.start && (t<ride.start || t>ride.end+.11))assert.ok(previous.distanceTo(point)<.30,p.id+' '+t);
      previous.copy(point);
    }
  }
});

test('the claimed model follows the bus, disappears on board and returns on the platform',()=>{
  const {i,p,plan}=trips[0], ride=plan.route.steps.find(s=>s.type==='ride');
  const bus=new Vector3(2,1.53,4);
  const walkers=createWalkers({followPoint:id=>id==='west-bus'?bus:null});
  for(const time of [ride.start-.5,ride.start+10,ride.end+.5]){
    const now=epoch+time*1000;
    walkers.setLife({epoch,travelEpoch:epoch,states:[read(i,now)]});
    walkers.update(time,now);
    const riding=time>ride.start&&time<ride.end;
    assert.equal(walkers.mode(p.id)==='west-bus',riding);
    assert.ok(walkers.westRides.has(plan.route.busDeparture));
    assert.equal(!!walkers.targets.find(a=>a.person===p).hidden,riding);
    if(riding) assert.ok(walkers.lookup(p.id).distanceTo(bus)<.31);
  }
});

test('residents can pass a slower commuter on the waterfront ramp without overlapping',()=>{
  const table=westPassengerSchedule(),a=new Vector3(),b=new Vector3();
  for(const currentEpoch of [undefined,epoch])for(const {plan:{route}} of trips){
    for(let t=route.start;t<route.end;t+=.025){
      if(!westPassengerPosition(route,t,a))continue;
      table.update(t,currentEpoch);
      for(const other of table.plans){
        if(route.busDeparture===other.busDeparture || !westPassengerPosition(other,t,b))continue;
        assert.ok(a.distanceTo(b)>.64,'Overlap at '+t);
      }
    }
  }
});
