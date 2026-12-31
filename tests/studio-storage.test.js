import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultRoom,roomError,removePlacement,movePlacement,maxFurnishings} from '../src/suite-layout.js';
import {packFurniture,unpackFurniture,putBack} from '../src/studio-storage.js';

const makeRoom=()=>defaultRoom({id:'resident-02'},'coast');

test('storage keeps desktop contents together and remaps indices without mutating the draft',()=>{
  const room=makeRoom();
  const i=room.items.findIndex((_,index)=>room.items.filter(p=>p.on===index).length>=2);
  room.items[i].color='#347688';
  const before=structuredClone(room);
  const bundle=packFurniture(room,i);
  const cleared=removePlacement(room,i),index=cleared.items.length;
  assert.equal(index+bundle.length,room.items.length);
  assert.equal(roomError(cleared),null);
  const restored=putBack(cleared,bundle);
  assert.equal(roomError(restored),null);
  assert.deepEqual(restored.items[index],room.items[i]);
  assert.deepEqual(restored.items.slice(index+1),bundle.slice(1).map(p=>({...p,on:index})));
  const moved=movePlacement(restored,index,{...restored.items[index],x:1});
  for(const [j,p] of bundle.slice(1).entries()){
    assert.equal(moved.items[index+1+j].on,index);
    assert.ok(Math.abs(moved.items[index+1+j].x-p.x-(1-room.items[i].x))<.001);
  }
  assert.deepEqual(room,before);
});

test('a stored accessory detaches from its old support and attaches only where it fits',()=>{
  const room=makeRoom(),i=room.items.findIndex(p=>p.on!=null);
  const bundle=packFurniture(room,i),cleared=removePlacement(room,i);
  const moved=unpackFurniture({...cleared,items:[]},bundle);
  assert.equal(moved.items[0].on,undefined);
  const restored=putBack(cleared,bundle);
  assert.equal(roomError(restored),null);
  assert.equal(restored.items.at(-1).on,room.items[i].on);
});

test('restoring a group over capacity never silently drops its contents',()=>{
  const room=makeRoom();
  const bundle=packFurniture(room,room.items.find(p=>p.on!=null).on);
  const full={...room,items:Array(maxFurnishings-1).fill(room.items[0])};
  assert.equal(unpackFurniture(full,bundle),null);
  assert.equal(putBack(full,bundle),null);
  assert.equal(full.items.length,maxFurnishings-1);
});
