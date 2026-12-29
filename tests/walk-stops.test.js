import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {walkStops,walkStop,nearbyStop,stopLanding} from '../src/walk-stops.js';
import {stationAccess,trainState,railPoint} from '../src/rail-geometry.js';
import {stations} from '../src/rail-data.js';
import {calls} from '../src/west-bay-service.js';
import {westPosition} from '../src/west-bay-position.js';
import {gates,stops} from '../src/west-bay.js';
import {planRide} from '../src/walk-ride.js';
import {createWalkGround} from '../src/walk-ground.js';
import {streetTrails} from '../src/street-walk.js';
import {walkStart} from '../src/free-walk.js';
import {makeLandmarks} from '../src/models.js';
import {makeBridges} from '../src/bridges.js';
import {makeScooterBridge} from '../src/scooter-bridge.js';
import {createTransit} from '../src/transport.js';
import {createWalkRailings} from '../src/walk-railings.js';

const trails=streetTrails();
const landmarks=makeLandmarks(()=>{});
const rails=createWalkRailings([landmarks,makeBridges().group,makeScooterBridge().group,createTransit(()=>{}).infrastructure]);
const ground=createWalkGround(trails,landmarks,rails);

test('the nine station jumps and four B1 gates all resolve to the surveyed stop',()=>{
  assert.equal(walkStops.length,13);
  for (const [i,s] of stations.entries()) {
    const stop=walkStop('train',i);
    const {platform,landing,position}=stationAccess(s);
    const {point}=walkStart(trails.find(t=>t.id==='station-'+s.island));
    assert.equal(stop.name,s.name);
    assert.equal(nearbyStop(ground.safeSpawn(point,s.island)),stop);
    assert.equal(nearbyStop(platform,s.island),stop);
    assert.equal(nearbyStop(landing,s.island),stop);
    assert.equal(nearbyStop(position.clone().setY(platform.y),s.island),null);
  }
  for (const [i,s] of stops.entries()) {
    const stop=walkStop('bus',i);
    assert.equal(stop.name,s.name);
    assert.equal(nearbyStop(gates[i],stop.area),stop);
    assert.equal(nearbyStop(new Vector3(s.x,gates[i].y,s.z),stop.area),null);
  }
  assert.equal(walkStop('train',stations.length),null);
  assert.equal(walkStop('bus',-1),null);
});

test('all stops leave shoulder room and a clear first stride towards the pedestrian exit',()=>{
  for (const stop of walkStops) {
    const p=stopLanding(stop,ground);
    assert.ok(p,stop.name);
    assert.equal(nearbyStop(p),stop);
    assert.equal(nearbyStop(p,'wrong-level'),null);
    assert.equal(nearbyStop({...p,y:p.y+.6}),null);
    assert.ok(stop.point.distanceTo(p)<.01);
    for (let i=0;i<16;i++) {
      const a=i*Math.PI/8;
      const x=p.x+Math.cos(a)*.34, z=p.z+Math.sin(a)*.34;
      assert.equal(ground.sample(x,z,p.y,p.area)?.area,p.area,stop.name);
    }
    let y=p.y;
    for (let i=1;i<=45;i++) {
      const x=p.x+.05*i*Math.sin(p.heading),z=p.z-.05*i*Math.cos(p.heading);
      const hit=ground.sample(x,z,y,p.area);
      assert.equal(hit?.area,p.area,stop.name+' step '+i);
      y=hit.y;
      if (i===45) assert.equal(nearbyStop({x,y,z,area:p.area}),null);
    }
    if (stop.kind==='train') {
      const {turn}=stations[stop.index];
      for (let i=-50;i<=50;i++) {
        const track=railPoint(turn+i*.0002);
        assert.ok(Math.hypot(p.x-track.x,p.z-track.z)>2,stop.name);
      }
    }
  }
});

test('the arriving service and its physical alighting point agree, including both directions at shared B1 stops',()=>{
  for (const [index,station] of stations.entries()) {
    const ride=planRide(walkStop('train',index),station.arrival);
    const state=trainState(ride.arrive);
    assert.ok(state.stopped);
    const destination=walkStop(ride.kind,ride.to);
    assert.equal(state.station.name,destination.name);
    assert.equal(nearbyStop(stopLanding(destination,ground)),destination);
  }
  for (const call of calls) {
    const ride=planRide(walkStop('bus',call.stop),call.arrive);
    const vehicle=westPosition(ride.arrive);
    const destination=walkStop(ride.kind,ride.to);
    assert.ok(vehicle.atStop && vehicle.door>.99);
    assert.equal(vehicle.stop,call.next);
    assert.equal(destination.index,call.next);
    assert.equal(nearbyStop(stopLanding(destination,ground)),destination);
  }
});

test('a temporary obstruction only permits an alternative landing towards the pedestrian exit',()=>{
  const stop=walkStop('train',1);
  const obstacle={
    sample(x,z,y,area){
      if (Math.hypot(x-stop.point.x,z-stop.point.z)<.18) return null;
      return ground.sample(x,z,y,area);
    }
  };
  const p=stopLanding(stop,obstacle);
  assert.equal(nearbyStop(p),stop);
  assert.ok((p.x-stop.point.x)*Math.sin(p.heading)-(p.z-stop.point.z)*Math.cos(p.heading)>.18);
  assert.equal(stopLanding(stop,{sample:()=>null}),null);
});
