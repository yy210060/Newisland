import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {palettes,furnishingById} from '../src/furnishings.js';
import {defaultRoom,roomError,usePoint,posePoint} from '../src/suite-layout.js';
import {buildSuite} from '../src/suite-scene.js';
import {suiteRoutine} from '../src/suite-routine.js';
import {positionInSuite} from '../src/resident-home.js';
import {visitPosition} from '../src/neighbourhood.js';
import {residents} from '../src/citizens.js';

test('twelve suites keep a bounded render budget, one light, movable drapes, and release every mesh',()=>{
  const scene=new Scene();
  for(const {id} of palettes){
    const room=defaultRoom({...residents[9],companionKind:'cat'},id);
    const root=buildSuite(room),api=root.userData;
    scene.add(root);
    assert.equal(api.items.length,room.items.length);
    for(const [i,item] of api.items.entries()){
      assert.equal(item.userData.itemIndex,i);
      assert.equal(item.position.x,room.items[i].x);
    }
    const light=root.getObjectByProperty('isLight',true);
    const day=light.intensity;
    api.setNight(1);
    assert.ok(light.intensity>day);
    assert.equal(root.getObjectByName('lamp-spill').visible,true);
    const curtain=root.getObjectByName('suite-drape').parent;
    api.setCurtain(false);
    assert.equal(curtain.scale.x,1);
    api.setCurtain(true);
    assert.ok(curtain.scale.x<.4);
    for(const [i,p] of room.items.entries())if(furnishingById.get(p.id).action==='light')api.setActive(i,false);
    assert.equal(root.getObjectByName('lamp-spill').visible,false);
    let triangles=0,calls=0,lights=0;
    const alive=new Set();
    root.traverse(o=>{
      if(o.isLight)lights++;
      if(!o.isMesh)return;
      calls++;
      triangles+=o.geometry.index.count/3*(o.count??1);
      for(const r of [o.geometry,o.material,o.material.map].filter(Boolean)){
        alive.add(r);r.addEventListener('dispose',()=>alive.delete(r));
      }
    });
    assert.equal(lights,1);
    assert.ok(calls<52&&triangles<90000,id+' '+calls+' '+triangles);
    api.dispose();api.dispose();
    assert.equal(alive.size,0);
    assert.equal(scene.children.length,0);
  }
});

test('a resident follows the moved bed and their preferred activity without changing the ledger',()=>{
  const point=new Vector3();
  for(const person of residents){
    const design=defaultRoom(person);
    const occupant={...person,studioInterest:'games',roomDesign:design};
    const state=Object.freeze({id:person.id,phase:'sleep',startsAt:10000,endsAt:100000});
    const view={occupant,suite:suiteRoutine(design),x:4,y:1.6,z:7};
    const actions=new Set();
    for(let t=state.startsAt;t<state.endsAt;t+=80){
      assert.ok(positionInSuite(state,t,view,point));
      actions.add(view.activity.action);
      assert.ok(Math.abs(point.x-view.x)<5.2&&Math.abs(point.z-view.z)<2.825);
      if(occupant.usesWheelchair)assert.equal(view.activity.sit??0,0);
    }
    for(const a of ['walk','meal','computer','sleep'])assert.ok(actions.has(a),person.id+' '+a);
    assert.equal(view.activity.action,'sleep');
    const bed=design.items[0];
    assert.ok(Math.abs(point.x-(view.x+bed.x))<=.73&&Math.abs(point.z-(view.z+bed.z))<=.73);
    assert.equal(positionInSuite({...state,phase:'work'},30000,view,point),false);
    assert.equal(positionInSuite(state,state.endsAt,view,point),false);
  }
});

test('an edited floor plan supplies safe points for supper, pets and the visitor sleep pose',()=>{
  for(const {id} of palettes){
    const room=defaultRoom({...residents[2],companionKind:'dog'},id);
    const suite=suiteRoutine(room);
    const view={occupant:{...residents[2],roomDesign:room},suite,x:0,z:0,y:0};
    const seats=[];
    for(const guest of [false,true]){
      const meal={host:residents[2],partner:residents[2],guest,location:residents[2].id,elapsed:14};
      const p=new Vector3();
      assert.ok(visitPosition(meal,view,p));
      assert.equal(meal.action,'meal');
      assert.equal(meal.seat,.34);
      seats.push(p);
    }
    assert.ok(seats[0].distanceTo(seats[1])>.64);
    const dog=room.items.find(p=>p.id==='pet2');
    assert.deepEqual(suite.petStep(0),{x:dog.x,z:dog.z});
    const pos=posePoint(room,0),bed=room.items[0];
    assert.equal(pos.x,bed.x);
    assert.equal(pos.z,bed.z);
    assert.equal(pos.y,.34);
  }
  const room={...defaultRoom(),items:[{id:'bed1',x:2.5,z:1,r:3}]};
  assert.equal(roomError(room),null);
  assert.ok(usePoint(room,0));
  const view={occupant:{...residents[1],roomDesign:room},suite:suiteRoutine(room),x:0,z:0,y:0};
  const point=new Vector3();
  assert.ok(positionInSuite({id:'resident-02',phase:'sleep',startsAt:10000,endsAt:90000},88000,view,point));
  assert.ok(Math.abs(point.x-1.78)<.001&&Math.abs(point.z-1)<.001);
});

test('a visiting wheelchair user keeps their own mobility settings, even with a walking host',()=>{
  const room=defaultRoom(residents[0]),suite=suiteRoutine(room);
  const host={...residents[0],usesWheelchair:false},visitor={...residents[1],usesWheelchair:true};
  const view={occupant:host,suite,x:0,y:0,z:0};
  const meal={host,partner:host,location:host.id,guest:true,elapsed:14};
  const destination=new Vector3();
  assert.ok(visitPosition(meal,view,destination,visitor));
  assert.equal(meal.action,'meal');
  assert.equal(meal.sit,0);
  assert.equal(meal.standing,true);
});

test('using the desk and bed changes the screen and duvet once per activity',()=>{
  const person={...residents[0],studioInterest:'games'};
  const room=defaultRoom(person);
  const root=buildSuite(room);
  const view={occupant:person,suite:root.userData,x:0,y:0,z:0};
  const state={phase:'sleep',startsAt:0,endsAt:90000};
  const monitor=root.userData.items[room.items.findIndex(p=>['appliance3','appliance4'].includes(p.id))].children[0];
  const mattress=root.userData.items[0].children[0];
  const screen=monitor.geometry,duvet=mattress.geometry;
  const p=new Vector3();
  positionInSuite(state,30000,view,p);
  assert.equal(view.activity.action,'computer');
  assert.notEqual(screen,monitor.geometry);
  const active=monitor.geometry;
  positionInSuite(state,30001,view,p);
  assert.equal(active,monitor.geometry);
  positionInSuite(state,80000,view,p);
  assert.notEqual(active,monitor.geometry);
  assert.notEqual(duvet,mattress.geometry);
  root.userData.dispose();
});

test('the garden cat keeps its own saved link, follows a moved basket and stays clear of closed tents',async()=>{
  const {createWalkers}=await import('../src/walkers.js');
  const {gardenCat}=await import('../src/pet-home.js');
  const {isRoomClear}=await import('../src/suite-layout.js');
  const person=residents[0];
  const profile=Object.freeze({id:gardenCat,companion:person.id,note:'unchanged'});
  const before=structuredClone(profile);
  const occupant={...person,roomDesign:defaultRoom({...person,companionKind:'cat'},'loft')};
  const {roomDesign:room}=occupant;
  const mat=room.items.find(p=>p.id==='pet3');
  mat.x+=Math.sign(mat.x)*.045;
  assert.equal(roomError(room),null);
  const actors=createWalkers({});
  actors.setLife({epoch:0,states:[{...person,phase:'sleep',destination:person.home,startsAt:0,endsAt:102000}]});
  actors.setCompanions([profile]);
  const suite=suiteRoutine(room);
  actors.setCutaway({occupant,suite,x:0,y:2,z:0,size:[10.4,5.65]});
  actors.update(90,90000);
  assert.equal(actors.lookup(gardenCat).x,mat.x);
  assert.equal(actors.lookup(gardenCat).z,mat.z);
  assert.equal(actors.companionKind(person.id),'cat');
  assert.deepEqual(profile,before);
  const closed={...room,items:room.items.map(p=>p===mat?{...p,id:'pet5'}:p)};
  const {petPoint,petHeight}=suiteRoutine(closed);
  assert.ok(isRoomClear(closed,petPoint.x,petPoint.z));
  assert.equal(petHeight,0);
});
