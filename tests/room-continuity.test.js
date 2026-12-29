import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Box3,Matrix4} from 'three';
import {makeInterior,makeLandmarks} from '../src/models.js';
import {placesById,buildingAccess} from '../src/places.js';
import {groundById} from '../src/islands.js';
import {roomContinuity} from '../src/room-continuity.js';

const landmarks=makeLandmarks(()=>{});
const scene=new Group();
scene.add(landmarks);
const controller=roomContinuity(landmarks);
function interior(id,staffFloor=0){
  const p=placesById.get(id),room=makeInterior(p,groundById.get(p.island),staffFloor);
  Object.assign(room.userData,{cutaway:id,staffFloor});
  scene.add(room);
  return room;
}
function advance(room,t=0,night=false,still=false){
  controller.update(room,room?.position,4,t,night,still,false,false);
}
function close(room){
  room.removeFromParent();
  advance(null);
}

test('only the nearest facade gets a glazed room, with a stricter phone threshold',()=>{
  const room=interior('villa');
  const display=()=>landmarks.getObjectByName('glazed-room-previews');
  controller.update(null,room.position,3.3,0,false,false,true);
  assert.ok(!display());
  controller.update(null,room.position,4,1,false,false,true);
  assert.equal(display().parent.userData.exterior,'villa');
  assert.ok(display().getObjectByName('window-furnishings').count>20);
  assert.ok(display().getObjectByName('window-glass').material.transparent);
  controller.update(null,room.position,1,1,false,false,true);
  assert.ok(!display());
  close(room);
});

test('the roof lifts, the facade recedes, and the original exterior stays unchanged',()=>{
  const room=interior('hospital');
  const exterior=landmarks.getObjectsByProperty('isGroup',true).find(x=>x.userData.exterior==='hospital');
  const raw=exterior.children.find(m=>m.isInstancedMesh);
  const saved=raw.instanceMatrix.array.slice();
  advance(room);
  const shell=room.getObjectByName('opening-facade');
  const start=shell.children.map(m=>m.instanceMatrix.array.slice());
  advance(room,.35);
  const moved=axis=>shell.children.some((m,k)=>m.instanceMatrix.array.some((v,i)=>i%16===axis&&Math.abs(v-start[k][i])>.12));
  assert.ok(moved(13)&&moved(12)&&moved(14));
  assert.deepEqual(saved,raw.instanceMatrix.array);
  advance(room,1);
  assert.ok(!room.getObjectByName('opening-facade'));
  const clock=room.getObjectByName('room-clock-second-hand');
  const first=clock.rotation.z;
  advance(room,2);
  assert.notEqual(first,clock.rotation.z);
  close(room);
});

test('lift carriage follows actual 101 landings, with a clear lobby and distinct lighting',()=>{
  const place=placesById.get('tower'),tints=new Set();
  let last,room;
  for(const floor of [0,1,2,3,4,1]){
    room?.removeFromParent();
    room=interior('tower',floor);
    advance(room,0);
    const car=room.getObjectByName('mall-lift-car');
    const [x,y,z]=buildingAccess(place,floor).lift;
    assert.equal(car.position.x,x-place.local[0]);
    assert.equal(car.position.z,z-place.local[1]);
    assert.equal(car.position.y,last??buildingAccess(place,1).lift[1]);
    const start=car.position.y;
    advance(room,.23);
    assert.ok((car.position.y-start)*(y-car.position.y)>0);
    advance(room,2);
    assert.ok(Math.abs(car.position.y-y)<1e-6);
    tints.add(room.children.find(m=>m.isPointLight).color.getHex());
    const {x:cx,z:cz}=car.position;
    const landing=new Box3().setFromArray([cx-.51,y+.06,cz-.51,cx+.51,y+1.19,cz+.79]);
    const box=new Box3(),matrix=new Matrix4();
    for(const mesh of room.children.filter(o=>o.isInstancedMesh)){
      if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,matrix);
        box.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
        assert.ok(!landing.intersectsBox(box),'blocked lift on floor '+(floor+1));
      }
    }
    last=y;
  }
  assert.equal(tints.size,5);
  close(room);
});

test('reduced motion skips the transition and holds fans and blinds still',()=>{
  const room=interior('villa');
  advance(room,0,true,true);
  assert.ok(!room.getObjectByName('opening-facade'));
  const rotor=room.getObjectByName('ceiling-fan'),shade=room.getObjectByName('operable-blinds');
  const a=rotor.rotation.y,b=shade.instanceMatrix.array.slice();
  advance(room,5,true,true);
  assert.equal(rotor.rotation.y,a);
  assert.deepEqual(shade.instanceMatrix.array,b);
  advance(room,6);
  assert.notEqual(rotor.rotation.y,a);
  assert.notDeepEqual(shade.instanceMatrix.array,b);
  close(room);
});

test('home lights share address timing, different addresses fade separately and reduced motion bypasses the fade',async()=>{
  const {nightBatch,windowSchedule}=await import('../src/night-lighting.js');
  const building=new Group();
  building.userData.exterior='villa';
  const windows=nightBatch(Array.from({length:3},(_,i)=>({x:i,y:2,z:0,w:.46,h:.35,d:.025})));
  windows.userData.windowPanes=[0,1];
  windows.userData.units=[1,2,1];
  building.add(windows);
  const clock={value:16};
  const update=windowSchedule(building,[{id:'one',home:'villa',floor:0,room:1},{id:'two',home:'villa',floor:0,room:2}],clock);
  update(1,()=> 'read');
  const fade=windows.geometry.attributes.roomFade;
  assert.equal(fade.getZ(0),fade.getZ(2));
  assert.notEqual(fade.getZ(0),fade.getZ(1));
  assert.ok(fade.getX(1)<fade.getY(1));
  clock.value=22;
  update(2,()=> 'sleep');
  assert.ok(fade.getX(0)>fade.getY(0));
  clock.value=0;
  update(3,()=> 'meal');
  assert.equal(fade.getW(0),0);
});

test('the blind controls override the day and night cycle, even with reduced motion',()=>{
  for(const id of ['campus','villa','hospital','tower','red-tile-home-3']){
    const room=interior(id);
    const slat=(mode,night,still)=>{
      room.userData.lighting=mode;
      advance(room,7,night,still);
      return room.getObjectByName('operable-blinds').instanceMatrix.array[4*16+13];
    };
    const closed=slat('read',false,true);
    const open=slat('open',true,true);
    const day=slat('auto',false,true),night=slat('auto',true,true);
    assert.ok(closed<night && night<day && day<open,id);
    assert.equal(slat('rest',false,false),closed,id);
    assert.equal(slat('open',false,false),open,id);
    close(room);
  }
});
