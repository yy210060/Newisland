import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {createWalkGround} from '../src/walk-ground.js';
import {makeLandmarks} from '../src/models.js';
import {streetTrails} from '../src/street-walk.js';
import {makeBridges, bridgePath, bridgeLobbies, housingTransfer, lobbyApproach} from '../src/bridges.js';
import {links, dailyLinks, groundById} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';
import {gateZ} from '../src/entrances.js';
import {terraces, entranceLine} from '../src/terraces.js';
import {stations} from '../src/rail-data.js';
import {stationAccess, stationFeeder} from '../src/rail-geometry.js';
import {approaches, hallPoint} from '../src/west-bay.js';
import {bayLifts} from '../src/west-bay-transfer.js';
import {makeScooterBridge, walkwayStart, walkwayEnd, walkwayPoint} from '../src/scooter-bridge.js';
import {civicLiftBase, deck} from '../src/civic-access.js';
import {waterCourt} from '../src/district-designs.js';
import {places, buildingAccess} from '../src/places.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {createTransit} from '../src/transport.js';
import {landmarkLots} from '../src/architecture.js';
import {ateliers} from '../src/district-ateliers.js';

const trails=streetTrails();
const landmarks=makeLandmarks(()=>{});
const rails=createWalkRailings([landmarks,makeBridges().group,makeScooterBridge().group,createTransit(()=>{}).infrastructure]);
const ground=createWalkGround(trails,landmarks,rails);
const {sample,liftAt,safeSpawn}=ground;
const local=(id,x,y,z)=>{
  const land=groundById.get(id);
  return new Vector3(land.x+x,y,land.z+z);
};

// Feed each step the last *returned* height. Using the precomputed target
// instead would hide discontinuities and false level switches at crossings.
function follow(points) {
  let y=points[0].y, area;
  for (let i=1;i<points.length;i++) {
    const a=points[i-1], b=points[i];
    const n=Math.ceil(a.distanceTo(b)/.055);
    for (let j=0;j<=n;j++) {
      const p=a.clone().lerp(b,j/n);
      const result=sample(p.x,p.z,y,area);
      assert.ok(result,'blocked at '+p.toArray());
      assert.ok(Math.abs(result.y-p.y)<.15,'wrong level at '+p.toArray());
      ({y,area}=result);
    }
  }
  return area;
}

test('tour destinations and out-of-bounds starts always resolve to a walkable point on the correct island',()=>{
  for (const {island,points,id} of trails) {
    for (const point of [points.at(-1),points[0],new Vector3(800,0,900)]) {
      const p=safeSpawn(point,island);
      assert.equal(p.area,island,id);
      assert.deepEqual(sample(p.x,p.z,p.y,p.area),{area:island,y:p.y},id);
    }
  }
});

test('cross the campus forecourt in arbitrary directions, through the gate and up the stairs',()=>{
  const start=local('soochow',0,1.65,gateZ+3.55);
  for (let i=0;i<16;i++) {
    const v=new Vector3(Math.cos(i*Math.PI/8),0,Math.sin(i*Math.PI/8)).multiplyScalar(1.25);
    assert.equal(follow([start,start.clone().add(v)]),'soochow');
  }
  const stairs=entranceLine(terraces.campus,false).reverse().map(p=>local('soochow',...p));
  assert.equal(follow([start,...stairs]),'soochow');
});

test('hard limits include buildings, gate piers, open sea, the pond, and memorial grounds and approaches',()=>{
  const {local:[hx,hz]}=places.find(p=>p.id==='red-tile-home-1');
  const points=[new Vector3(200,1.65,110),local('soochow',0,2,-1),local('soochow',3.08,1.65,gateZ),
    local('red-tile-village',hx,1.65,hz),local('okinawa',-7,1.65,9.85),
    local('environment',waterCourt[0],1.65,waterCourt[1]),local(memorialId,0,1.65,0)];
  for (const [from,to] of links) if ([from,to].includes(memorialId)) {
    const path=bridgePath(from,to);
    points.push(path[Math.floor(path.length/2)]);
  }
  for (const {x,z} of points) assert.equal(sample(x,z),null,[x,z].join(','));
  assert.equal(sample(NaN,20),null);
});

test('both accessible ramps and stair treads reach all terrace doors',()=>{
  for (const t of Object.values(terraces)) for (const ramp of [true,false]) {
    const path=entranceLine(t,ramp).map(p=>local(t.island,...p));
    const door=path[0];
    assert.equal(sample(door.x,door.z-.4,door.y,t.island),null,'walked through '+t.island+' wall');
    assert.equal(follow(path),t.island);
    assert.equal(follow(path.reverse()),t.island);
  }
});

function checkLift(a,b,hill=false) {
  const ride=liftAt(a);
  assert.ok(ride);
  assert.equal(ride.hill,hill);
  assert.ok(b.distanceTo(ride)<.001);
  assert.ok(a.distanceTo(ride.from)<.001);
  assert.ok(a.distanceTo(liftAt(ride))<.001);
  assert.ok(sample(ride.x,ride.z,ride.y,ride.area));
}

test('all public spans cross in both directions, with lifts only at raised landings',()=>{
  for (const [from,to] of [...links,...dailyLinks]) {
    if ([from,to].includes(memorialId)) continue;
    const path=bridgePath(from,to);
    if (bridgeLobbies.has(to) && path.length===4 && path[1].y>path[0].y+1) {
      for (const [id,top] of [[from,path[1]],[to,path[2]]]) {
        const {base,axis}=bridgeLobbies.get(id);
        assert.equal(follow([base.clone().addScaledVector(axis,-lobbyApproach),base]),id);
        checkLift(base,top);
      }
      path.pop();
      path.shift();
    }
    assert.equal(follow(path),to);
    assert.equal(follow(path.reverse()),from);
  }
  assert.equal(liftAt(new Vector3(1,1.65,8)),null);
});

test('Anju station connects to both Guandu landings but has no direct island shortcut',()=>{
  const [lowA,topA,topB,lowB]=bridgePath('housing','housing-services-island');
  const branch=housingTransfer.path;
  assert.equal(follow([...branch,topA]),'housing');
  assert.equal(follow([...branch,topB]),'housing-services-island');
  checkLift(topA,lowA);
  checkLift(topB,lowB);
  const {shore,landing}=stationAccess(stations.find(s=>s.island==='housing'));
  const mid=shore.clone().lerp(landing,.5);
  assert.equal(sample(mid.x,mid.z,mid.y),null);
  const over=topA.clone().lerp(topB,.4);
  assert.equal(sample(over.x,over.z,1.65),null);
});

test('walk the other station piers and the scooter bridge promenade without entering the traffic lane',()=>{
  for (const station of stations) {
    if (station.island==='housing') continue;
    const {shore,landing,platform}=stationAccess(station);
    assert.equal(follow([shore,landing,platform]),station.island);
  }
  const walk=Array.from({length:100},(_,i)=>walkwayPoint(walkwayStart+(walkwayEnd-walkwayStart)*i/99));
  assert.equal(follow(walk),'housing-services-island');
  const lane=walkwayPoint((walkwayStart+walkwayEnd)/2,2.14);
  assert.equal(sample(lane.x,lane.z,lane.y),null);
});

test('inclined lift, summit steps, old town street and civic skywalk retain separate elevations',()=>{
  const hill=trails.find(t=>t.id==='hill-lift').points;
  checkLift(hill[6],hill[7],true);
  follow(hill.slice(0,7));
  follow(hill.slice(7));
  for (const id of ['yanbaru','qixing']) follow(trails.find(t=>t.id===id).points);
  checkLift(civicLiftBase,civicLiftBase.clone().setY(deck));
});

test('West Bay concourse connects both island approaches and the station via its two lifts',()=>{
  const [north,south]=approaches();
  for (const entry of [north,south]) {
    const [door,ring]=entry.path;
    const corner=door.clone().setZ(door.z+(entry===north ? -1 : 1));
    assert.equal(follow([door,corner,ring]),entry.island);
  }
  const [left,right]=bayLifts.map(({x,z,bottom})=>new Vector3(x,bottom,z));
  const a=left.clone().setY(4.60), b=right.clone().setY(4.60);
  assert.equal(follow([south.path[0],hallPoint(-64,25.5),hallPoint(-55.8,25.5),left]),'west-bay');
  checkLift(left,a);
  assert.equal(follow([a,hallPoint(-53,32,4.60),b]),'west-bay');
  checkLift(right,b);
  const {shore,landing,platform}=stationAccess(stations.find(s=>s.island==='children'));
  const seam=stationFeeder(shore,landing);
  const joint=landing.clone().lerp(shore,(seam.x-landing.x)/(shore.x-landing.x));
  assert.equal(follow([right,seam,joint,landing,platform]),'children');
});

test('landmark interiors, independent bookstall walls, and arcade posts are solid while all entrance sills remain accessible',()=>{
  for (const [area,[x,z]] of Object.entries(landmarkLots)) {
    const p=local(area,x,1.65,z);
    assert.equal(sample(p.x,p.z),null,area);
  }
  const [x,z]=ateliers.soochow;
  const stall=local('soochow',x-1.67,1.65,z-1.09);
  assert.equal(sample(stall.x,stall.z,stall.y),null);
  assert.ok(sample(stall.x+.5,stall.z+1.45,stall.y));
  const [cx,cz,w,d]=landmarkLots.migration;
  const post=local('migration',cx-(w-.15)/2,1.65,cz+d/2+.51);
  assert.equal(sample(post.x,post.z,post.y),null);
  assert.ok(sample(post.x+(w-.15)/6,post.z,post.y));
  for (const place of places.filter(p=>p.interior)) {
    const p=local(place.island,...buildingAccess(place).door);
    assert.equal(sample(p.x,p.z,p.y)?.area,place.island,place.id);
    assert.equal(sample(p.x,p.z-.42,p.y),null,place.id);
  }
});
