import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {crowdGrid,bodyRadius,reach} from '../src/crowd-space.js';

import {passingSpace} from '../src/foot-traffic.js';
import {createWalkers} from '../src/walkers.js';
import {animals,residents} from '../src/citizens.js';
import {gardenCat} from '../src/pet-home.js';
import {bridgePath,makeBridges} from '../src/bridges.js';
import {links,dailyLinks} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {makeScooterBridge,walkwayPoint} from '../src/scooter-bridge.js';

test('crowd grid crosses cell boundaries, separates floors and excludes stale or distant tracks',()=>{
  const grid=crowdGrid(), point={x:-.04,y:1.7,z:reach-.03};
  const opposite={x:.04,y:1.65,z:reach+.1}, upper={...opposite,y:3.05};
  for(let i=0;i<1000;i++)grid.add({x:i*.3+reach,y:1.7,z:point.z});
  grid.add(upper);grid.add(opposite);
  assert.deepEqual(grid.near(point),[opposite]);
  grid.clear();
  assert.deepEqual(grid.near(point),[]);
  grid.add(upper);
  assert.deepEqual(grid.near(upper),[upper]);
});

test('physical footprints stay independent of camera and appearance',()=>{
  const resident=bodyRadius({kind:'resident'});
  assert.ok(bodyRadius({kind:'cat'})<bodyRadius({kind:'dog'}));
  assert.ok(bodyRadius({kind:'dog'})<resident);
  assert.ok(bodyRadius({kind:'resident',usesWheelchair:true})>resident);
  assert.ok(bodyRadius({kind:'resident'},true)>resident);
  assert.equal(bodyRadius({kind:'representative',outfit:'coat'}),resident);
});

test('stationary visitors and staff have room at pavement level, never on a different floor or in a vehicle',()=>{
  for(const type of ['player','pupil','visitor in bus','overhead','indoor']){
    const traffic=passingSpace([]);
    const feet={x:0,y:type==='overhead'?4.6:1.7,z:0};
    const player={feet,onBoard:type==='visitor in bus',insideRoom:type==='indoor'};
    const staff={feet,actor:{scale:1.03,role:'pupil'}};
    for(let i=-65;i<=65;i++){
      const p={x:0,y:1.7,z:.05*i};
      traffic.begin(i*40,type==='pupil'?null:player,type==='pupil'?[staff]:null);
      traffic.pass(0,p,i*40);
      if(type==='player'||type==='pupil')assert.ok(Math.hypot(p.x,p.z)>.62,type);
      else assert.equal(p.x,0,type);
      if(i===65)assert.equal(p.x,0);
    }
    assert.equal(feet.x,0);
  }
});

test('wheelchairs keep a straighter course, rain gear and cycles get extra clearance',()=>{
  for(const type of ['wheelchair','rain','cycle','walking']){
    const traffic=passingSpace([]);
    const body={person:{usesWheelchair:type==='wheelchair'},cycle:type==='cycle',umbrella:type==='rain'};
    body.radius=bodyRadius(body.person,body.cycle);
    const pedestrian={umbrella:body.umbrella,radius:.315};
    let last=0;
    for(let i=-90;i<90;i++){
      const p={x:0,y:1.7,z:.04*i},q={...p,z:-p.z};
      traffic.begin(i*40);
      traffic.pass(0,p,i*40,body);traffic.pass(1,q,i*40,pedestrian);
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=body.radius+pedestrian.radius,type);
      assert.ok(Math.abs(p.x-last)<.032);
      if(!i){
        if(body.person.usesWheelchair)assert.ok(Math.abs(p.x)<Math.abs(q.x));
        if(body.umbrella)assert.ok(Math.abs(p.x-q.x)>1.26);
        if(body.cycle)assert.ok(Math.abs(p.x-q.x)>.87);
      }
      last=p.x;
    }
  }
});

test('the player cannot run into a discarded duplicate of their own resident avatar',()=>{
  const walker=createWalkers(null);
  const target=walker.targets.find(t=>t.person===residents[0]);
  assert.equal(target.feet,walker.lookup(residents[0].id));
  assert.ok(target.radius>0);
  walker.setStreetVisitor(residents[0].id);
  walker.update(0);
  assert.equal(target.radius,0);
  walker.setStreetVisitor(null);
  walker.update(.1);
  assert.ok(target.radius>0);
});

test('passing under rain on each active bridge respects the actual handrails even outside free walk',()=>{
  const rail=createWalkRailings([makeBridges().group,makeScooterBridge().group]);
  const body={umbrella:true,radius:.315};
  for(const [from,to] of [...links,...dailyLinks]){
    if(from===memorialId || to===memorialId)continue;
    const path=bridgePath(from,to);
    // Sample a crossing in the middle of the longest span.
    let a,b,length=0;
    for(let i=1;i<path.length;i++){
      const here=path[i-1],there=path[i];
      const d=Math.hypot(there.x-here.x,there.z-here.z);
      if(d>length){a=here;b=there;length=d;}
    }
    const traffic=passingSpace();
    for(let i=-50;i<=50;i++){
      const t=i*Math.min(.009, .06/length);
      const p=a.clone().lerp(b,.5+t),q=a.clone().lerp(b,.5-t);
      traffic.begin();
      traffic.pass(0,p,i*40,body);traffic.pass(1,q,i*40,body);
      for(const v of [p,q])assert.ok(!rail(v.x,v.y,v.z),from+' to '+to);
    }
  }
  const traffic=passingSpace();
  const visitor={feet:walkwayPoint(20,-.385)};
  let nearest=10;
  for(let i=-75;i<=75;i++){
    const p=walkwayPoint(20+i*.05,-.385);
    traffic.begin(i*40,visitor);
    traffic.pass(0,p,i*40,body);
    nearest=Math.min(nearest,p.distanceTo(visitor.feet));
    assert.ok(!rail(p.x,p.y,p.z));
  }
  assert.ok(nearest>=.62);
});

test('a blocked side gives way to the safer one and a constriction borrows time only before arrival',()=>{
  const ground={sample:(x,z,y)=>x<-.2 ? null : {y}};
  const visitor={feet:{x:0,y:1.7,z:0},crowdGround:ground};
  const detour=passingSpace([]),pinch=passingSpace([{minX:-3,maxX:-.25,minZ:-4,maxZ:4}]);
  let slowed=false;
  for(let i=-70;i<=70;i++){
    const p={x:0,y:1.7,z:i*.05},q={...p};
    detour.begin(i*40,visitor);
    detour.pass(0,p,i*40);
    assert.ok(p.x>=-.2);
    if(!i)assert.ok(p.x>.62);
    pinch.begin(i*40,visitor);
    pinch.pass(0,q,i*40,{remaining:(70-i)*.04});
    const delay=i*.05-q.z;
    assert.ok(delay>=0 && delay<.6);
    if(delay>.3)slowed=true;
    if(i===70)assert.deepEqual(q,{x:0,y:1.7,z:i*.05});
  }
  assert.ok(slowed);
});

test('a crossing pupil and an overtaking visitor have time to pass at low and high frame rates',()=>{
  for(const fps of [15,60])for(const speed of [.8,1.5,3.2])for(const role of ['pupil','visitor']){
    const traffic=passingSpace([]);
    const feet={x:0,y:1.7,z:0};
    const player={feet},staff=[{actor:{role,scale:.82},feet}];
    for(let i=-3*fps;i<3*fps;i++){
      const t=i/fps,p={x:0,y:1.7,z:1.24*t};
      if(role==='pupil')feet.x=speed*t;
      else feet.z=speed*t;
      traffic.begin(t*1000,role==='visitor'?player:null,role==='pupil'?staff:null);
      traffic.pass(0,p,t*1000);
      assert.ok(Math.hypot(p.x-feet.x,p.z-feet.z)>.62,role);
    }
  }
});

test('dogs and cats avoid other walkers, keeping their original rendezvous with their own companion',()=>{
  for(const animal of animals.slice(0,2))for(const companion of ['owner','different person']){
    const traffic=passingSpace([]),person={id:'owner'};
    const pet={person:animal,companion,radius:bodyRadius(animal)};
    for(let i=-60;i<60;i++){
      const p={x:0,y:1.7,z:.05*i},q={...p,z:-p.z};
      traffic.begin();
      traffic.pass(0,p,i*40,{person});
      traffic.pass(1,q,i*40,pet);
      if(companion==='owner')assert.deepEqual([p.x,q.x],[0,0]);
      else assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>=.315+pet.radius);
    }
  }
});

test('exterior pets expose their live feet while a cat at home or on a lap never blocks a public path',()=>{
  const walkers=createWalkers({});
  const pets=walkers.targets.filter(t=>animals.includes(t.person));
  for(const t of pets){
    assert.equal(t.feet,walkers.lookup(t.person.id));
    assert.equal(t.radius,bodyRadius(t.person));
  }
  const cat=pets.find(t=>t.person.id===gardenCat);
  for(let i=0;i<=40;i++)walkers.update(.05*i,1000+i*50);
  assert.equal(walkers.gardenPet.activity?.name,'veranda');
  assert.equal(cat.radius,0);
});
