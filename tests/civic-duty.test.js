import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {servicePeople} from '../src/citizens.js';
import {makeCozyPeople} from '../src/cozy-people.js';
import {residentAppearance} from '../src/resident-appearance.js';
import {serviceState} from '../src/service-clock.js';
import {engineMoving,enginePosition,fireDoor,firefighterPosition,firefighterRiding,
  officerPosition,dutyGesture,dutyFacing,positionCase} from '../src/service-routes.js';
import {createWalkers, residentScale} from '../src/walkers.js';
import {createTransit} from '../src/transport.js';

test('fire crew and engine move continuously, boarding through an open door while stopped',()=>{
  const p=new Vector3(),h=new Vector3(),crew=new Vector3();
  const previous=p.clone(),previousHeading=h.clone(),previousCrew=crew.clone();
  let riding,changes=0;
  for(let t=0;t<=79000;t+=20){
    const s=serviceState('fire',0,t);
    enginePosition(s,t,p,h);
    firefighterPosition(s,t,crew,h);
    const onboard=firefighterRiding(s,t);
    if(t){
      assert.ok(previous.distanceTo(p)<.017);
      assert.ok(previousHeading.angleTo(h)<.018);
      assert.ok(previousCrew.distanceTo(crew)<.021);
      if(riding!==onboard){
        assert.equal(fireDoor(s,t),1);
        changes++;
      }
    }
    if(engineMoving(s,t)){
      assert.ok(onboard);
      assert.equal(fireDoor(s,t),0);
    }
    if(!onboard)assert.ok(crew.distanceTo(p)>.60);
    previous.copy(p);
    previousHeading.copy(h);
    previousCrew.copy(crew);
    riding=onboard;
  }
  assert.equal(changes,4);
});

test('the cab hinge, riding visibility and duty bag follow the same clock in rain and after a seek',()=>{
  const transit=createTransit(()=>{}),walkers=createWalkers(transit);
  walkers.setLife({epoch:0,states:[]});
  walkers.setRain(true);
  const fire=walkers.targets.find(t=>t.person.id==='service-fire');
  const door=transit.group.getObjectByName('appliance-cab-door');
  const bag=walkers.group.getObjectByName('police-found-bag');
  // A passenger can be seen checking the returned truck before the next shift.
  for(const [t,open,aboard] of [[6,true,true],[12,false,true],[20.3,true,false],
    [27,false,false],[36,true,true],[45,false,true],[58,true,false],[63,false,false]]){
    transit.update(t,t,null,false);
    walkers.update(t,t*1000);
    assert.equal(Math.abs(door.rotation.y)>1,open,'door at '+t);
    assert.equal(fire.hidden,aboard,'rider at '+t);
    assert.equal(walkers.mode(fire.person.id)==='fire-truck',aboard);
  }
  for (const t of [40,47,58,66]) {
    walkers.update(t,t*1000);
    assert.ok(bag.visible);
    if(t===40)assert.equal(bag.position.y,1.66);
    if(t===47||t===58)assert.ok(bag.position.y>1.75 && bag.position.distanceTo(walkers.lookup('service-police'))<.7);
    if(t===66)assert.equal(bag.position.y,2.39);
  }
});

test('the uniformed GLB reaches the handle before lifting it and carries it to the desk',async t=>{
  const bytes=await readFile(new URL('../public/art/cozy-wardrobe.glb',import.meta.url));
  const wardrobe=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>wardrobe);
  globalThis.document={};
  t.after(()=>{delete globalThis.document;});
  const person=servicePeople.find(p=>p.facility==='police');
  const group=new Group(),bag=new Group(),origin=new Vector3(),hand=new Vector3(),handle=new Vector3();
  const art=makeCozyPeople(group,[person],[residentAppearance(person)]);
  await art.ready;
  art.show(new Map([[person.id,origin]]));
  const gait={phase:0,angle:0,motion:0,pedal:0};
  for(const t of [44300,44800,45500,48100,55200,61000,63500,66000]){
    const s=serviceState('police',0,t);
    officerPosition(s,t,origin);
    gait.gesture={reach:0,lift:0,yaw:0,wave:0,pitch:0,lean:0};
    dutyGesture(s,t,gait.gesture);
    gait.angle=dutyFacing(s,t,gait.angle);
    assert.ok(art.pose(0,origin,gait,residentScale(person),'#4e6c87','walk'));
    positionCase(bag,s,t,art.grip(0,hand),gait.angle);
    handle.copy(bag.position);
    handle.y+=.342;
    assert.ok(bag.position.y>=1.66);
    if(t<66000)assert.ok(hand.distanceTo(handle)<.02);
    else assert.ok(hand.distanceTo(handle)>.15);
  }
});
