import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {passingSpace,walkingGrade} from '../src/foot-traffic.js';
import {Vector3} from 'three';
import {groundById,links,dailyLinks} from '../src/islands.js';
import {blockedOutdoorConnections,islandFootways} from '../src/routes.js';
import {bridgePath,makeBridges} from '../src/bridges.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {verandaBlocks} from '../src/cat-routine.js';
import {outdoorFootprints} from '../src/outdoor-paths.js';
import {memorialId} from '../src/memorial.js';

test('pedestrian centre lines stay clear of buildings, the garden and the actual bridge rails',()=>{
  assert.deepEqual(blockedOutdoorConnections,[]);
  const rail=createWalkRailings([makeBridges().group]);
  const p=new Vector3();
  function check(a,b,area,boxes){
    const n=Math.max(1,Math.ceil(a.distanceTo(b)*20));
    for(let i=0;i<=n;i++){
      p.lerpVectors(a,b,i/n);
      // Doorways can enter the 0.34 setback, but cannot enter another wall.
      const blocked=boxes.some(q=>p.x>q.minX+.34&&p.x<q.maxX-.34&&p.z>q.minZ+.34&&p.z<q.maxZ-.34);
      if(blocked||rail(p.x,p.y,p.z)||verandaBlocks(p.x,p.y,p.z,area))
        assert.fail(area+' obstructed at '+p.toArray());
    }
  }
  for(const [id,island] of groundById){
    const boxes=outdoorFootprints(island);
    for(const [a,b] of islandFootways(id))check(a,b,id,boxes);
  }
  for(const [from,to] of [...links,...dailyLinks]){
    if(from===memorialId||to===memorialId)continue;
    const path=bridgePath(from,to);
    for(let i=1;i<path.length;i++)check(path[i-1],path[i],from+' to '+to,[]);
  }
});

test('slightly staggered perpendicular crossings yield consistently at different frame rates',()=>{
  for(const fps of [15,25,60])for(const speed of [.83,1.25,1.8])for(const lag of [-.16,0,.16]){
    const street=passingSpace([]);
    for(let i=-3*fps;i<=3*fps;i++){
      const t=i/fps;
      const a={x:0,y:1.7,z:1.25*t},b={x:speed*(t+lag),y:1.7,z:0};
      street.begin();
      street.pass(0,a,t*1000);
      street.pass(1,b,t*1000);
      assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.70);
      assert.equal(a.z,1.25*t);
      assert.equal(b.x,speed*(t+lag));
      if(i===3*fps)assert.deepEqual([a.x,b.z],[0,0]);
    }
  }
});

test('Two walkers separate symmetrically without changing their destination or pace',()=>{
  const street=passingSpace([]);
  for(let i=-60;i<=60;i++){
    const a={x:0,y:1.7,z:i*.05},b={...a,z:-a.z};
    street.begin();street.pass(0,a,1e4+i*40);street.pass(1,b,1e4+i*40);
    assert.ok(Math.abs(a.x+b.x)<.00001);
    assert.equal(a.z,i*.05);
    if(!i)assert.ok(Math.abs(a.x-b.x)>.8);
    if(i===60)assert.equal(a.x,0);
  }
});
test('Paths by walls, including front doors, never get shifted into the wall',()=>{
  const street=passingSpace([{minX:0,maxX:2,minZ:-5,maxZ:5}]);
  for(let i=-60;i<=60;i++){
    const a={x:-.03,y:1.7,z:i*.05},b={...a,z:-a.z};
    street.begin();street.pass(0,a,1e4+i*40);street.pass(1,b,1e4+i*40);
    assert.equal(a.x,-.03);
  }
});
test('Grid-aligned steps, lifts and teleports are excluded from slope compensation',()=>{
  assert.equal(walkingGrade(.2,.1,.5,false),0);
  assert.equal(walkingGrade(.2,.1,0,true),0);
  assert.equal(walkingGrade(.2,.1,1.2,true),0);
  assert.ok(walkingGrade(0,.4,.25,true)<=.4);
  const slope=n=>Array.from({length:n}).reduce(g=>walkingGrade(g,-.1/n,.5/n,true),0);
  assert.ok(Math.abs(slope(8)-slope(60))<.0001 && slope(8)<-.19);
});
