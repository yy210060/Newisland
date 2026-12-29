import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {campusOnApproach,createCampusHall} from '../src/walk-campus.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {createWalkCamera} from '../src/walk-camera.js';
import {freeWalker} from '../src/free-walk.js';
import {terraces,entranceLine,terraceBase} from '../src/terraces.js';
import {terraceArt} from '../src/terrace-art.js';
import {groundById} from '../src/islands.js';
import {streetTrails} from '../src/street-walk.js';
import {waishuanghsiGate} from '../src/waishuanghsi-gate.js';

const trails=streetTrails(), t=terraces.campus;
const land=groundById.get(t.island);
const floor=terraceBase+t.rise,offset=new Vector3(land.x,0,land.z);
function setup(){
  const map=new Group(),district=new Group(),exterior=new Group();
  district.userData.area=land.id;
  district.position.copy(offset);
  exterior.userData.exterior='campus';
  district.add(exterior,terraceArt(t),waishuanghsiGate());
  map.add(district);
  const ground=createWalkGround(trails,map,createWalkRailings([map]));
  return {map,exterior,...createCampusHall(map,ground)};
}

test('the accessible route and steps both reach the same room without a jump, in either direction',()=>{
  const {ground,dispose}=setup();
  for(const ramp of [false,true]){
    const path=[[0,floor,-1],...entranceLine(t,ramp)].map(p=>new Vector3(...p).add(offset));
    for(const points of [path,[...path].reverse()]){
      let y=points[0].y;
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i],n=Math.ceil(a.distanceTo(b)/.025);
        for(let j=0;j<=n;j++){
          const p=a.clone().lerp(b,j/n);
          const sample=ground.sample(p.x,p.z,y,land.id);
          assert.equal(sample?.area,land.id,String(p.toArray()));
          assert.ok(Math.abs(sample.y-p.y)<.1);
          y=sample.y;
        }
      }
    }
  }
  dispose();
});

test('only the doorway is open, with collision on desks, shelves and chairs, and free aisles',()=>{
  const {ground,dispose}=setup();
  const sample=(x,z)=>ground.sample(land.x+x,land.z-1+z,floor,land.id);
  for(let i=-116;i<=116;i++){
    const x=i*.05;
    assert.equal(!!sample(x,2.71),Math.abs(x)<.825);
    assert.equal(sample(x,-2.76),null);
  }
  for(const side of [-1,1]){
    for(let i=-55;i<=55;i++)assert.equal(sample(side*5.74,i*.05),null);
    for(const [x,z] of [[2.68,.61],[2.68,1.32],[3.2,-2.44],[4.08,2.38]])
      assert.equal(sample(side*x,z),null);
    for(const [x,z] of [[.81,.50],[2.68,-1.14],[4.99,.61]])assert.ok(sample(side*x,z));
  }
  dispose();
});

test('walk through the automatic door, turn in the room and return to the same street and camera',()=>{
  const {map,ground,hall,update,dispose,exterior,indoors}=setup();
  const view=new PerspectiveCamera(),aim=new Vector3();
  const walker=freeWalker(ground,createWalkCamera([map],undefined,indoors),{changed:()=>update(walker.feet,false)});
  walker.select(trails.find(t=>t.id==='campus'));
  const start=walker.feet.clone();
  const leaves=hall.children[1].children.filter(o=>o.userData.walkLeaf);
  const width=()=>leaves[1].position.x-leaves[0].position.x;
  const closed=width();
  assert.ok(hall.visible&&!exterior.visible);
  walker.held.add('forward');
  walker.step(5.1);
  assert.ok(width()>closed*2.8);
  walker.step(2.1);
  assert.equal(update(walker.feet,false),'inside');
  assert.equal(walker.feet.y,floor);
  for(const third of [true,false]){
    walker.setThird(third);
    walker.aim(view,aim,.46);
    assert.ok(view.position.z<land.z+t.door);
    assert.ok(view.position.y<floor+2);
  }
  walker.setThird(true);
  walker.turn(Math.PI,0);
  walker.step(7.2);
  assert.ok(walker.feet.distanceTo(start)<1e-6);
  assert.equal(width(),closed);
  update(null);
  assert.ok(exterior.visible&&!hall.visible);
  update(start,true);
  assert.ok(!exterior.visible);
  dispose();
  assert.ok(exterior.visible&&!hall.parent);
});

test('the classroom allocates on approach and frees its resources after crossing the campus boundary',()=>{
  const map=new Group(),district=new Group(),exterior=new Group();
  district.userData.area=land.id;
  exterior.userData.exterior='campus';
  district.add(exterior);map.add(district);
  const distant={x:land.x+45,z:land.z,y:floor};
  const classroom=campusOnApproach(map,createWalkGround(trails,map),true);
  classroom.update(distant,false);
  assert.equal(classroom.hall,undefined);
  const seat={x:land.x,z:land.z,y:floor};
  for(let i=0;i<2;i++){
    assert.equal(classroom.update(seat,false),'inside');
    const lamp=classroom.hall.getObjectByProperty('isPointLight',true);
    assert.equal(lamp.visible,false);
    classroom.update(seat,true);
    assert.ok(lamp.visible);
    let released=false;
    classroom.hall.getObjectByName('room-shade').geometry.addEventListener('dispose',()=>{released=true;});
    classroom.update(distant,true);
    assert.ok(released);
    assert.equal(map.children.length,1);
    assert.ok(exterior.visible);
  }
  classroom.dispose();
});
