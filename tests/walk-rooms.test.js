import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {walkRooms,createWalkRooms} from '../src/walk-rooms.js';
import {makeLandmarks} from '../src/models.js';
import {places} from '../src/places.js';
import {streetTrails} from '../src/street-walk.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkRailings} from '../src/walk-railings.js';

test('all walk-in interiors have a passable doorway, real fixtures and the same street on exit',()=>{
  const map=makeLandmarks(()=>{});
  const street=createWalkGround(streetTrails(),map,createWalkRailings([map]));
  const rooms=createWalkRooms(map,street);
  assert.equal(walkRooms.length+1,places.filter(p=>p.interior).length);
  const n=map.children.length;
  for(const {place,landing,w,d,x,z,floor} of walkRooms){
    const feet=new Vector3().copy(landing),area=landing.area;
    const original=map.children.find(o=>o.userData.area===area).children.find(o=>o.userData.exterior===place.id&&o.userData.place===place.id);
    feet.z+=.56;
    assert.equal(rooms.update(feet,area,false),'approach',place.id);
    assert.ok(!original.visible);
    assert.equal(map.children.length,n+1);
    assert.ok(rooms.shell.getObjectByName('room-shade'));
    const move=az=>{
      const hit=rooms.ground.sample(feet.x,az,feet.y,area);
      assert.equal(hit?.area,area,place.id+' z '+az);
      assert.ok(Math.abs(hit.y-feet.y)<.22,place.id);
      feet.y=hit.y;
      feet.z=az;
      rooms.update(feet,area,true);
    };
    const start=feet.z;
    for(let i=1;i<=43;i++)move(start-i*.04);
    assert.equal(rooms.inside?.id,place.id);
    assert.equal(rooms.ground.sample(x+w/2,z,floor,area),null);
    assert.equal(rooms.ground.sample(x,z-d/2,floor,area),null);
    assert.ok(rooms.clip(feet.clone().setY(floor+1.05),new Vector3(0,1,0),2)<.9);
    for(let i=42;i>=0;i--)move(start-i*.04);
    assert.ok(!rooms.inside);
    rooms.update(null);
    assert.ok(original.visible);
    assert.equal(map.children.length,n);
    assert.ok(street.sample(feet.x,feet.z,feet.y,area),place.id);
  }
  rooms.dispose();
});
