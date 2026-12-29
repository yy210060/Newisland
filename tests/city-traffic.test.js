import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3,Color,Matrix4,Group} from 'three';
import {shuttleOpening,shuttleDoors} from '../src/shuttle-doors.js';
import {shuttleTimes} from '../src/travel-schedule.js';
import {reserveTraffic} from '../src/reserve-traffic.js';
import {scooterReserve} from '../src/scooter-reserve.js';
import {groundById} from '../src/islands.js';
import {crossings,bayCount} from '../src/road-life.js';
import {deckPoint,makeScooterBridge} from '../src/scooter-bridge.js';
import {ambulanceBay} from '../src/ambulance.js';
import {calls,westDepartures,westPeriod,westService} from '../src/west-bay-service.js';
import {westTimetable} from '../src/west-bay-timetable.js';
import {westPosition} from '../src/west-bay-position.js';
import {westBayBus} from '../src/west-bay-bus.js';

test('Only the three remaining reserve strips get a courier. U-turns stay on the lane and the fleet sleeps off camera',()=>{
  const traffic=reserveTraffic(), lanes=traffic.group.children;
  const ids=['learning-island','leisure-island','airport-island'];
  assert.equal(lanes.length,ids.length);
  traffic.update(0,true,{intersectsSphere:()=>false});
  assert.ok(lanes.every(lane=>!lane.visible && !lane.children.length));
  const directions=lanes.map(()=>new Set());
  const last=lanes.map(()=>null);
  const p=new Vector3();
  for(let i=0;i<=750;i++) {
    traffic.update(i/12,true,null,[],[],false,i>=300);
    lanes.forEach((lane,k)=>{
      const id=ids[k],ground=groundById.get(id);
      const {local,size,buffer}=scooterReserve(id);
      assert.equal(lane.children.length,1);
      assert.ok(lane.geometry.attributes.normal.getY(0)>.99);
      const bike=lane.children[0];
      assert.equal(bike.children.length,3);
      bike.getWorldPosition(p);
      assert.ok(Math.abs(p.x-ground.x-local[0])<=size[0]/2-buffer);
      assert.ok(Math.abs(p.z-ground.z-local[1])<=size[1]/2-buffer);
      if(last[k])assert.ok(p.distanceTo(last[k])<.09);
      last[k]=p.clone();
      if(Math.abs(Math.cos(bike.rotation.y))>.999)directions[k].add(Math.sign(Math.cos(bike.rotation.y)));
    });
  }
  assert.ok(directions.every(turns=>turns.size===2));
  traffic.update(100,true,null,[],[],true,true);
  lanes.forEach((lane,k)=>assert.ok(lane.children[0].getWorldPosition(p).equals(last[k])));
  traffic.update(200,false);
  assert.equal(traffic.group.visible,false);
});

test('A rider slows before a person, fully yields and resumes only when the way is clear',()=>{
  const traffic=reserveTraffic();
  const tick=(t,people=[])=>traffic.update(t,true,null,people,[],false,false);
  for(let i=0;i<=40;i++)tick(i/20);
  const bike=traffic.group.children[0].children[0];
  const start=bike.getWorldPosition(new Vector3());
  const person=start.clone().add(new Vector3(1.82,0,0));
  const travelled=()=>bike.getWorldPosition(new Vector3()).distanceTo(start);
  let last=0;
  for(let i=41;i<200;i++) {
    tick(i/20,[person]);
    assert.ok(travelled()<1.04);
    if(i>150)assert.equal(travelled(),last);
    last=travelled();
  }
  assert.ok(last>.81);
  for(let i=200;i<240;i++)tick(i/20);
  assert.ok(travelled()>1.9);
});

test('Both crossing beacons change shape as well as colour, even with flashing disabled',()=>{
  const {signals}=makeScooterBridge(),lights=signals.lamps;
  const modes=new Map([['pedestrian','ground']]);
  const c=new Color(),a=new Matrix4(),b=new Matrix4();
  for(const [i,{z}] of crossings.entries()) {
    const n=4+2*bayCount+16+i*12;
    lights.getColorAt(n,c);assert.equal(c.getHexString(),'ff5745');
    lights.getMatrixAt(n+4,a);
    signals.sense(1,true,new Map([['pedestrian',deckPoint(z)]]),modes);
    lights.getColorAt(n,c);assert.equal(c.getHexString(),'68ffd2');
    lights.getMatrixAt(n+4,b);assert.ok(!a.equals(b));
    signals.sense(2,true,new Map(),modes);
    lights.getMatrixAt(n+4,b);assert.ok(a.equals(b));
  }
});

test('B1 station and readable timetable count down to arrival, then switch to departure, in both directions',()=>{
  for(const {stop,arrive,leave} of calls.filter(c=>c.stop===1)) {
    for(const d of [-westPeriod,0,100*westPeriod]) {
      for(const t of [arrive-7,arrive-.2,arrive,leave-.01,leave]) {
        const seconds=t+d;
        const {boarding,eta}=westDepartures(seconds).find(call=>call.stop===stop);
        assert.equal(boarding,t>=arrive && t<leave);
        if(t<leave)assert.equal(eta,Math.max(0,Math.ceil(arrive-t)));
        const text=westTimetable({...westService(seconds),seconds}).next;
        assert.ok(text.includes(boarding?'停靠中':eta+' 秒 後到站'));
      }
    }
  }
});

test('B1 brakes and signals on the kerb side before standing, then signals to pull away',()=>{
  const bus=westBayBus(),lamps=bus.vehicle.getObjectByName('west-bus-lights');
  const c=new Color();
  for(const {stop,arrive,leave} of calls) {
    for(const seconds of [arrive-2,leave-1]) {
      const state=westPosition(seconds);
      bus.update(state,true,true);
      const side=(stop===0?1:-1)*(seconds<arrive?1:-1);
      for(let i=0;i<4;i++) {
        lamps.getColorAt(10+i,c);
        assert.equal(c.getHexString(),(i%2?1:-1)===side?'ffb330':'294759');
      }
      lamps.getColorAt(state.forward?0:2,c);
      assert.equal(c.getHexString(),'ff674d');
    }
  }
});

test('The hospital bay has reversing lights and stays at four batches; no strobing in reduced motion',()=>{
  const bay=ambulanceBay();
  const lamps=bay.group.children[0];
  const lit=()=>lamps.instanceColor.array.filter(v=>v>1).length;
  bay.update(0,true,false);const idle=lit();
  bay.update(0,true,true);const night=lit();
  assert.ok(night>idle);
  bay.update(73,true,true);assert.ok(lit()>night);
  const version=lamps.instanceColor.version;
  bay.update(74,true,true);
  assert.equal(lamps.instanceColor.version,version);
  assert.equal(bay.group.children.length,4);
});

test('The Nagoya shuttle opens its doorway at both stops and retracts before the body turns or moves',()=>{
  const {board,shop,leaveShop,airport}=shuttleTimes;
  const bus=new Group(),update=shuttleDoors(bus);
  const panel=bus.children[0],m=new Matrix4();
  assert.equal(bus.children.length,1);
  for(const s of [board-1,shop+1,leaveShop-1,airport+1]) {
    assert.equal(shuttleOpening(s),1);
    update(s,false,true);
    panel.getMatrixAt(4,m);
    assert.ok(m.elements[0]>.17);
  }
  for(const s of [null,board,board+1,shop-.01,242,245.99,leaveShop,airport-.01,328,330]) {
    assert.equal(shuttleOpening(s),0);
    update(s,true,true);
    panel.getMatrixAt(4,m);
    assert.ok(m.elements[0]<.004);
  }
});
