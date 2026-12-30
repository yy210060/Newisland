import test from 'node:test';
import assert from 'node:assert/strict';
import {residents} from '../src/citizens.js';
import {furnishings,furnishingById,palettes} from '../src/furnishings.js';
import {
  defaultRoom,roomError,roomEntry,roomY,isRoomClear,findPlacement,snapPlacement,
  movePlacement,removePlacement,planRoomPath,validateRoom,usePoint,posePoint
} from '../src/suite-layout.js';

const empty={...defaultRoom(residents[0]),items:[]};
test('all resident × theme combinations leave a wheelchair aisle, private bed, favourite and clear entry',()=>{
  assert.equal(new Set(residents.map(p=>defaultRoom(p).theme)).size,12);
  assert.equal(new Set(residents.map(p=>JSON.stringify(defaultRoom(p)))).size,residents.length);
  for(const p of residents){
    for(const {id} of palettes){
      const person=Object.freeze({...p,companionKind:'dog'});
      const room=defaultRoom(person,id);
      assert.equal(roomError(room),null,p.id+' '+id);
      assert.ok(room.items.some(i=>i.id==='pet2'));
      assert.ok(room.items.some(i=>i.id.startsWith('bed')));
      assert.ok(room.items.some(i=>i.id.startsWith('hobby')));
      assert.ok(isRoomClear(room,roomEntry.x,roomEntry.z));
      assert.ok(JSON.stringify(room).length<3072);
    }
  }
});
test('a path to each usable floor item clears the furniture even between samples',()=>{
  for(const {id} of palettes){
    const room=defaultRoom(residents[4],id);
    for(const [i,p] of room.items.entries()){
      const item=furnishingById.get(p.id);
      if(item.mount!=='floor')continue;
      const to=usePoint(room,i),pose=posePoint(room,i);
      assert.ok(to&&pose,id+' '+p.id);
      const path=planRoomPath(room,roomEntry,to);
      for(let j=1;j<path.length;j++){
        const a=path[j-1],b=path[j];
        for(let s=0;s<=30;s++){
          assert.ok(isRoomClear(room,a.x+(b.x-a.x)*s/30,a.z+(b.z-a.z)*s/30),id+' '+p.id);
        }
      }
    }
  }
});
test('each catalogue entry can be placed, including wall, rug and pendant types',()=>{
  for(const {id} of furnishings){
    const p=findPlacement(empty,id);
    assert.ok(p,id);
    const room={...empty,items:[p]};
    assert.ok(validateRoom(room));
    assert.ok(roomY(room,0)>=0);
  }
});
test('moving, turning or deleting a support keeps links coherent without mutating the original',()=>{
  const base={...empty,items:[{id:'table1',x:1,z:0,r:0}]};
  const onTable=findPlacement(base,'object1',0);
  assert.equal(onTable.on,0);
  const withCup={...base,items:[...base.items,onTable]};
  const cup=snapPlacement(withCup,1,1.24,0);
  assert.equal(cup.on,0);
  assert.equal(roomY(withCup,1),.76);
  const shifted=movePlacement(movePlacement(withCup,1,cup),0,{id:'table1',r:1,x:3,z:0});
  assert.deepEqual(shifted.items[1],{id:'object1',x:3,z:-.24,r:1,on:0});
  assert.equal(roomError(shifted),null);
  assert.equal(withCup.items[0].x,1);
  assert.deepEqual(removePlacement(shifted,0),empty);
});
test('invalid dimensions, support loops, blocked doors and split floor plans are rejected',()=>{
  for(const item of [{id:'x',x:0,z:0,r:0},{id:'bed1',x:NaN,z:1,r:0},{id:'table1',x:20,z:0,r:0},
    {id:'object2',on:0,r:0,x:0,z:0},{id:'bed1',r:2,x:.2,z:1},{id:'lamp1',r:2,x:0,z:0,color:'url()'}]){
    assert.equal(validateRoom({...empty,items:[item]}),null);
  }
  const chair={id:'seat2',x:0,z:0,r:1};
  assert.equal(roomError({...empty,items:[chair,chair]}),'overlap');
  const split={...empty,items:[-1.7,0,1.7].map(z=>({id:'table1',r:1,z,x:1.7}))};
  assert.equal(planRoomPath(split,roomEntry,{x:3,z:0}),null);
  split.items.push({id:'table1',x:3.56,z:1,r:1});
  assert.equal(roomError(split),'path');
  const clean=validateRoom({...empty,items:[{...chair,unexpected:'ignored'}],untrusted:'no'});
  assert.deepEqual(clean,{...empty,items:[chair]});
});

test('auto-placement on a furnished screen always agrees with the save validator',()=>{
  const room=defaultRoom({...residents[6],companionKind:'cat'},'muji');
  const before=structuredClone(room);
  let fits=0;
  for(const {id} of furnishings){
    const p=findPlacement(room,id);
    if(!p)continue;
    assert.equal(roomError({...room,items:[...room.items,p]}),null,id);
    fits++;
  }
  assert.ok(fits>260);
  assert.deepEqual(room,before);
});

test('temperament and personal interests set a desk, display and lighting without editing ownership',()=>{
  const interests={reading:'hobby11',nature:'hobby8',games:'hobby23',art:'hobby29',
    cooking:'hobby7',travel:'hobby33',sport:'hobby32',music:'hobby26'};
  const props={quiet:'object9',curious:'object47',outgoing:'object7',careful:'object50'};
  for(const theme of palettes)for(const [studioInterest,piece] of Object.entries(interests)){
    const rooms=new Set();
    for(const [temperament,prop] of Object.entries(props)){
      const p=Object.freeze({...residents[0],studioInterest,temperament});
      const room=defaultRoom(p,theme.id);
      assert.equal(roomError(room),null);
      assert.ok(room.items.some(item=>item.id===piece));
      assert.ok(room.items.some(item=>item.id===prop));
      rooms.add(JSON.stringify(room));
    }
    assert.equal(rooms.size,4);
  }
});
