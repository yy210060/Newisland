import test from 'node:test';
import assert from 'node:assert/strict';
import { planningData, coastline, length } from '../planning/transport.mjs';
import { groundById, ranges, okinawa } from '../src/islands.js';
import { railPoint } from '../src/rail-geometry.js';
import { layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { places } from '../src/places.js';
import { Line3, Vector3 } from 'three';

const { west, port, east } = planningData();
const positions = ([x,z])=>new Vector3(x,0,z);
const free = (site, [x,z], pad)=>places.filter(p=>p.island===site.id).every(p=>
  Math.abs(x-site.x-p.local[0])>=p.size[0]/2+pad || Math.abs(z-site.z-p.local[1])>=p.size[1]/2+pad);

test('west busway keeps clear of all shore and mountain contours and the coastal rail', () => {
  const barriers = [...groundById.values(),...ranges].map(coastline);
  barriers.push(Array.from({length:1024},(_,i)=>{
    const p=railPoint(i/1024);
    return [p.x,p.z];
  }));
  const target=new Vector3(), line=west.paths.flat().map(positions);
  let clearance=Infinity;
  for(const contour of barriers){
    const ring=contour.map(positions);
    for(let i=0;i<ring.length;i++){
      const edge=new Line3(ring[i],ring[(i+1)%ring.length]);
      for(const pt of line)clearance=Math.min(clearance,edge.closestPointToPoint(pt,true,target).distanceTo(pt));
    }
  }
  assert.ok(clearance>3, 'centerline clearance = '+clearance);
  assert.equal(west.period,2*(west.oneWay+west.layover));
  assert.equal(west.oneWay,west.run[0]+west.dwell+west.run[1]);
  for(const [i,span] of west.paths.entries()){
    assert.deepEqual(span[0],west.stops[i].at);
    assert.deepEqual(span.at(-1),west.stops[i+1].at);
    assert.ok(length(span)/(west.run[i]-4)<=1.6);
  }
});
test('the three new access spurs join existing ring nodes, walking routes and platforms', () => {
  for(const s of west.stops){
    assert.deepEqual(s.transfer[0],s.ring);
    assert.deepEqual(s.foot[0],s.ring);
    assert.deepEqual(s.transfer.at(-1),s.platform);
    for(let i=0;i<=100;i++){
      const point=positions(s.at).lerp(positions(s.ring),i/100);
      assert.ok(free(groundById.get(s.id),[point.x,point.z],.8),s.id);
    }
  }
});
test('the return stop fits the existing travel window, branch footprint and slope budget', () => {
  assert.deepEqual(port.paths[0].at(-1),port.paths[1][0]);
  assert.equal(port.leaveShop+14,port.arrival);
  assert.equal(port.arrival+6,port.departure);
  assert.equal(port.departure+50,port.airport);
  assert.ok(publicPlotFits(okinawa,[port.shelter[0]-okinawa.x,port.shelter[1]-okinawa.z,1.65,1.02],layoutConstraints(okinawa)));
  assert.ok(port.grade<2.1);
  for(const point of port.access) assert.ok(free(okinawa,point,.63));
});
test('the scooter plan retains pedestrian separation, two crossings and four unused reservations', () => {
  assert.equal(east.crossings.length,2);
  assert.equal(east.reserves.length,4);
  for(const row of east.bays)assert.ok(row.length>=east.eligible);
  for(const [x,z] of east.promenade) for(const road of east.paths){
    for(const [u,v] of road)assert.ok(Math.hypot(u-x,v-z)>1.3);
  }
});

test('port trial keeps the airport connection and a lower mean speed than the outbound bus',()=>{
  assert.equal(port.flight-port.airport,15);
  const outbound=port.paths.reduce((n,path)=>n+length(path),0)/(port.shop-port.board);
  assert.ok(length(port.paths[0])/(port.arrival-port.leaveShop)<outbound);
  assert.ok(length(port.paths[1])/(port.airport-port.departure)<outbound);
  for(const [i,path] of port.paths.entries()){
    assert.deepEqual(port.stops[i].at,path[0]);
    assert.deepEqual(port.stops[i+1].at,path.at(-1));
  }
});
