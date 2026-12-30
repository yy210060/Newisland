import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stations, lap, dwell } from '../src/rail-data.js';
import { transitPace } from '../src/transit-pace.js';
import { platformStatus } from '../src/transit-stops.js';
import { busStops, shuttleStep, shuttleRoadPoint } from '../src/okinawa.js';
import { trainState } from '../src/rail-geometry.js';

test('station displays wrap every lap, gates stay closed in transit and open for boarding', () => {
  for (const station of stations) for (const lapNumber of [-1, 0, 9]) {
    const t = station.arrival + lap * lapNumber;
    const status = dt => platformStatus(t + dt, station);
    assert.equal(status(-.5).message, '1 秒');
    assert.equal(status(-.5).aperture, 0);
    assert.equal(status(.31).aperture, 1);
    assert.equal(status(.31).message, '列車到站');
    assert.equal(status(dwell - .25).message, '即將發車');
    assert.equal(status(dwell).aperture, 0);
    assert.ok(trainState(t + .75).stopped);
    assert.ok(!trainState(t + dwell).stopped);
    assert.equal(platformStatus(t + .1, station, true).aperture, 1);
  }
});

test('transit accelerates, maintains the through schedule and brakes without drifting or reversing', () => {
  for (let i = 0; i <= 1000; i++) {
    const t = i / 1000;
    assert.ok(transitPace(t) >= transitPace(t - .001));
    if (t > .12 && t < .88) assert.equal(transitPace(t), t);
    assert.ok(Math.abs(transitPace(t) + transitPace(1 - t) - 1) < 1e-7);
  }
  assert.equal(transitPace(0), 0);
  assert.equal(transitPace(1), 1);
  assert.ok(transitPace(.001) < .0001);
});

test('shuttle shelters leave the passenger steps and driving lane clear', () => {
  for (const [turn, distance] of busStops) {
    const p = shuttleStep(turn, false, distance, -1.72);
    for (const way of [false, true]) assert.ok(p.distanceTo(shuttleStep(turn, way)) > 1.3);
    for (let i = 0; i < 360; i++) assert.ok(p.distanceTo(shuttleRoadPoint(i / 360, new THREE.Vector3())) > 1.05);
  }
});

test('platform signs clear heads and follow the nine splayed bridge approaches',async()=>{
  const {createTransit}=await import('../src/transport.js');
  const {stationAccess}=await import('../src/rail-geometry.js');
  const {infrastructure}=createTransit(()=>{});
  infrastructure.updateMatrixWorld(true);
  for(const station of stations){
    const stop=infrastructure.getObjectByName('station-'+station.island);
    const clock=stop.getObjectByName('platform-clock');
    const {shore}=stationAccess(station);
    const side=stop.worldToLocal(shore);
    const line=clock.position.x*side.z/side.x;
    const box=new THREE.Box3().setFromObject(clock.children[0],true);
    assert.ok(box.min.y-stop.position.y>1.60,station.name);
    assert.ok(box.max.y-stop.position.y<=1.91,station.name);
    assert.ok(Math.abs(clock.position.z-line)<.24,station.name);
    assert.ok(Math.abs(clock.position.z)+.815*clock.scale.x<1.4,station.name);
  }
});
