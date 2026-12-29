import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3} from 'three';
import {observer,headingName} from '../src/walk-minimap.js';
import {photoSession} from '../src/photo-session.js';
import {createTransit} from '../src/transport.js';
import {streetTrails} from '../src/street-walk.js';
import {freeWalker} from '../src/free-walk.js';
import {createWalkCamera} from '../src/walk-camera.js';
import {createWalkGround} from '../src/walk-ground.js';
import {bridgePath,housingTransfer} from '../src/bridges.js';
import {links,dailyLinks} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';

test('north-up map anchors at the feet through walking, turns, both perspectives and resuming',()=>{
  const trails=streetTrails(),ground=createWalkGround(trails);
  const visitor=freeWalker(ground,createWalkCamera([]));
  const session=photoSession(new Scene(),{});
  session.street=visitor;
  const pin=new Vector3();
  let yaw;
  visitor.updateMap=(...params)=>{yaw=observer(...params,visitor,pin);};
  visitor.select(trails[0]);
  session.set('walk',0,0);
  for(const third of [true,false]){
    visitor.reset();
    visitor.setThird(third);
    for(const cardinal of ['北','東北','東','東南','南','西南','西','西北','北']){
      session.aim(1,.45);
      assert.equal(headingName(yaw),cardinal);
      assert.deepEqual(pin,visitor.feet);
      assert.notDeepEqual(pin,session.view.position);
      visitor.turn(Math.PI/4,0);
    }
    visitor.reset();
    const start=visitor.feet.clone();
    visitor.held.add('forward');
    visitor.step(.13);
    assert.ok(start.distanceTo(visitor.feet)>0);
    session.aim(2,1.68);
    assert.deepEqual(pin,visitor.feet);
  }
  session.dispose();
});

test('the chart uses actual walkable ribbons including Anju while leaving memorial crossings closed',()=>{
  const displayed=[];
  createWalkGround(streetTrails(),null,null,path=>displayed.push(path));
  for(const [from,to] of [...links,...dailyLinks]){
    const path=bridgePath(from,to);
    const included=displayed.some(points=>points[0].x===path[0].x && points[0].z===path[0].z &&
        points.at(-1).x===path.at(-1).x&&points.at(-1).z===path.at(-1).z);
    assert.equal(included,from!==memorialId&&to!==memorialId,from+' to '+to);
  }
  assert.ok(displayed.includes(housingTransfer.path));
});

test('express and regular travel use the visible vehicle, independent of head turns and seat type',()=>{
  const scene=new Scene(),transit=createTransit(),pos=new Vector3(),pin=new Vector3();
  scene.add(transit.group,transit.infrastructure);
  const session=photoSession(scene,transit);
  let yaw;
  session.street={updateMap(...params){yaw=observer(...params,null,pin);}};
  for(const mode of ['train','bus']){
    const vehicle=mode==='train'?transit.group.getObjectByName('coastal-rail-car-0'):transit.bay.vehicle;
    transit.update(18,55);
    vehicle.getWorldPosition(pos);
    for(const seat of ['driver','passenger','chase']){
      session.set(mode,45,18,12,seat);
      session.street.expressSeconds=null;
      session.aim(18,.63);
      assert.ok(pin.distanceTo(pos)<1e-6);
      const look=session.view.getWorldDirection(new Vector3());
      assert.ok(Math.abs(yaw-Math.atan2(look.x,-look.z))<1e-6);
      session.street.expressSeconds=112;
      session.aim(18,.63);
      assert.ok(pin.distanceTo(pos)>1);
      session.paint(()=>assert.ok(vehicle.getWorldPosition(new Vector3()).distanceTo(pin)<1e-6));
    }
  }
  session.dispose();
});
