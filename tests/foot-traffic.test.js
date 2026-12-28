import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {passingSpace,walkingGrade} from '../src/foot-traffic.js';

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
