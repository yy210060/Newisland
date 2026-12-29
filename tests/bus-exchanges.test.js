import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Matrix4,OrthographicCamera,Vector3} from 'three';
import {residents} from '../src/citizens.js';
import {busGesture} from '../src/commuters.js';
import {legibleBoard,shuttleBoard,westBoard,drawBusBoard} from '../src/bus-displays.js';
import {busStops,shuttleStep} from '../src/okinawa.js';
import {passengers,passengerPosition} from '../src/passengers.js';
import {overseasPosition} from '../src/travel-motion.js';
import {shuttleCrossing,shuttleOpening} from '../src/shuttle-doors.js';
import {shuttleTimes} from '../src/travel-schedule.js';
import {westBayBus} from '../src/west-bay-bus.js';
import {westItinerary,westPassengers} from '../src/west-bay-passengers.js';
import {westPosition} from '../src/west-bay-position.js';
import {calls,westNames,westPeriod} from '../src/west-bay-service.js';
import {stops} from '../src/west-bay.js';

test('B1 doors unseat before sliding and every passenger clears the sill with the plate down',()=>{
  const bus=westBayBus(),m=new Matrix4();
  const doors=bus.vehicle.getObjectByName('west-bus-doors');
  const plate=bus.vehicle.getObjectByName('west-bus-plate');
  for(const {arrive,leave} of calls){
    for(const time of [arrive+.21,leave-.21]){
      const state=westPosition(time);
      bus.update(state,false,false);
      doors.getMatrixAt(state.side===1?2:0,m);
      assert.ok(Math.abs(m.elements[12])>.6111);
      assert.ok(Math.abs(Math.abs(m.elements[14])-.244)<1e-5);
    }
  }
  for(const person of westPassengers){
    const ride=westItinerary(person).steps.find(step=>step.type==='ride');
    if(!ride)continue;
    for(const [time,foot] of [[ride.start,ride.a],[ride.end,ride.b]]){
      const state=westPosition(time);
      bus.update(state,false,false);
      assert.ok(plate.visible && state.door===1);
      const {x,z}=stops[state.stop];
      assert.ok(Math.abs(Math.hypot(foot.x-x,foot.z-z)-.6)<1e-5);
    }
  }
});

test('B2 uses the right door in both directions, with separate passenger and resident transfers',()=>{
  const rider={tripStart:0,home:residents[0].home},step=new Vector3(),visitor=new Vector3();
  const transit={rider(type){assert.equal(type,'shuttle');}};
  const sample=t=>overseasPosition(rider,t*1000,transit,visitor);
  for(const post of passengers.filter(p=>p.bus!=null)){
    const returning=post.bus===1;
    const enter=returning?shuttleCrossing.leaveShop:shuttleCrossing.board;
    const exit=returning?shuttleCrossing.airport:shuttleCrossing.shop;
    const door=i=>shuttleStep(busStops[i][0],returning);
    for(const time of [post.enterAt,enter,exit,post.exitAt])assert.equal(shuttleOpening(time),1);
    assert.equal(sample(enter-.001),null);
    assert.ok(visitor.distanceTo(door(post.bus))<.01);
    assert.equal(sample(enter+.001),'shuttle');
    assert.equal(sample(exit-.001),'shuttle');
    assert.equal(sample(exit+.001),null);
    assert.ok(visitor.distanceTo(door(1-post.bus))<.01);
    assert.ok(passengerPosition(post,0,post.enterAt-.001,step));
    assert.ok(step.distanceTo(door(post.bus))<.04);
    assert.ok(passengerPosition(post,0,post.exitAt,step));
    assert.ok(step.distanceTo(door(1-post.bus))<.04);
    for(let t=post.enterAt;t<post.exitAt;t+=.1)assert.ok(!passengerPosition(post,0,t,step));
    for(const [start,end] of [[Math.max(150,post.waitAt),enter],[exit,post.exitAt+4.5]]){
      for(let t=start;t<end;t+=.02){
        if(!passengerPosition(post,0,t,step))continue;
        assert.equal(sample(t),null);
        assert.ok(step.distanceTo(visitor)>.64,'queue conflict '+t);
      }
    }
  }
});

test('shelter boards count down to the right stop and distinguish unloading from boarding',()=>{
  for(const [i,{stop,arrive,leave}] of calls.entries()){
    for(const offset of [-westPeriod,0,westPeriod*100]){
      const approach=westBoard(stop,arrive+offset-.1);
      assert.equal(approach.phase,'arrive');
      assert.equal(approach.seconds,1);
      assert.equal(approach.destination,westNames[i<3?3:0]);
      const parked=westBoard(stop,arrive+offset);
      assert.equal(parked.phase,'depart');
      assert.equal(parked.seconds,leave-arrive);
      assert.equal(westBoard(stop,leave+offset).phase,'arrive');
    }
  }
  const {board,shop,leaveShop,airport}=shuttleTimes;
  for(const [stop,arrival,departure] of [[0,airport,board],[1,shop,leaveShop]]){
    assert.equal(shuttleBoard(stop,null).phase,'idle');
    assert.equal(shuttleBoard(stop,arrival-1).phase,'arrive');
    assert.equal(shuttleBoard(stop,arrival).phase,'alight');
    const info=shuttleBoard(stop,departure-.7);
    assert.equal(info.phase,'depart');
    assert.equal(info.destination,busStops[1-stop][2]);
    const rows=[];
    drawBusBoard({fillRect(){},fillText:t=>rows.push(t)},0,'B2',busStops[stop][2],info);
    assert.ok(rows.includes(busStops[stop][2]) && rows.includes('00:01'));
    assert.equal(shuttleBoard(stop,airport+6).phase,'idle');
  }
});

test('postpone unreadable countdown texture updates at overview scale',()=>{
  const camera=new OrthographicCamera(-70,70,70,-70);
  const renderer={domElement:{height:900}};
  for(const height of [.34,.53]){
    camera.zoom=1;camera.updateProjectionMatrix();
    assert.equal(legibleBoard(renderer,camera,height),false);
    camera.zoom=4;camera.updateProjectionMatrix();
    assert.equal(legibleBoard(renderer,camera,height),true);
  }
});

test('bus passengers put devices away before boarding and hold a neutral pose with reduced motion',()=>{
  const passenger=passengers.find(p=>p.bus===1);
  const trip=westItinerary(westPassengers[3]);
  const wait=trip.steps.find(step=>step.type==='wait');
  const rider={};
  busGesture(rider,null,wait,trip.busDeparture,wait.start+2,false);
  assert.equal(rider.gesture.phone,1);
  busGesture(rider,passenger,null,null,passenger.waitAt+1.5,false);
  assert.equal(rider.gesture.watch,1);
  busGesture(rider,passenger,null,null,passenger.boardAt-.7,false);
  assert.ok(rider.gesture.lift>.8);
  for(const t of [passenger.enterAt-.01,passenger.exitAt+.01]){
    busGesture(rider,passenger,null,null,t,false);
    assert.ok(rider.gesture.crouch>.9);
    assert.equal(rider.gesture.lift+rider.gesture.watch+rider.gesture.phone,0);
    busGesture(rider,passenger,null,null,t,true);
    assert.ok(Object.values(rider.gesture).every(v=>v===0));
  }
});
