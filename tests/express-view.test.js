import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene,Vector3} from 'three';
import {photoSession} from '../src/photo-session.js';
import {createTransit} from '../src/transport.js';

const seats=['driver','passenger','chase'];
const camera=s=>[s.view.position.toArray(),s.view.quaternion.toArray(),s.focus.toArray(),s.view.near,s.view.fov];
const position=vehicle=>[vehicle.position.toArray(),vehicle.rotation.toArray(),vehicle.matrixWorld.toArray()];

test('the camera and all three coaches or B1 and its doors follow the same private frame, even on failed capture',()=>{
  const transit=createTransit(),scene=new Scene(),time=16.8;
  scene.add(transit.group,transit.infrastructure);
  const car=i=>transit.group.getObjectByName('coastal-rail-car-'+i);
  const bus=transit.bay.vehicle;
  const gates=transit.infrastructure.getObjectByName('platform-gates');
  const doors=bus.getObjectByName('west-bus-doors'),plate=bus.getObjectByName('west-bus-plate');
  const models=()=>({
    trains:[0,1,2].map(i=>position(car(i))),bus:position(bus),
    doors:Array.from(doors.instanceMatrix.array),plate:[plate.visible,...position(plate)],
    gates:Array.from(gates.instanceMatrix.array)
  });
  let still=false;
  function live(seconds){
    transit.update(time,seconds,null,still);
    scene.updateMatrixWorld(true);
    return models();
  }
  const session=photoSession(scene,transit);
  for(const [mode,seconds,reduced=false] of [['train',153.8],['train',0],['train',.3],['bus',-2],['bus',35],['bus',169],['bus',35,true]]){
    still=reduced;
    const vehicle=mode==='train'?car(0):bus;
    const personal=live(seconds);
    for(const seat of seats){
      session.street={expressSeconds:null};
      session.set(mode,seat==='chase'?-104:17,time,6,seat);
      session.aim(time,.68);
      const expected=camera(session);
      const initial=live(time);
      const {rail}=transit,service=transit.bay.state;
      session.street.expressSeconds=seconds;
      session.aim(time,.68);
      assert.deepEqual(camera(session),expected,mode+' '+seat);
      assert.deepEqual(models(),initial);
      const check=()=>{
        assert.equal(transit.rail,rail);
        assert.equal(transit.bay.state,service);
        assert.equal(transit.seconds,time);
        assert.equal(vehicle.visible,seat==='chase');
        const moved=models();
        assert.deepEqual(moved.trains,mode==='train'?personal.trains:initial.trains);
        assert.deepEqual(moved.bus,mode==='bus'?personal.bus:initial.bus);
        assert.deepEqual(moved.doors,mode==='bus'?personal.doors:initial.doors);
        assert.deepEqual(moved.plate,mode==='bus'?personal.plate:initial.plate);
        assert.deepEqual(moved.gates,mode==='train'?personal.gates:initial.gates);
        return 'captured';
      };
      assert.equal(session.paint(check),'captured');
      assert.deepEqual(models(),initial);
      assert.throws(()=>session.paint(()=>{check();throw Error('lost context');}),/lost context/);
      assert.deepEqual(models(),initial);
      assert.ok(vehicle.visible);
      assert.equal(scene.children.length,2);
      session.street.expressSeconds=null;
      session.aim(time,.68);
      assert.notDeepEqual(camera(session),expected);
      session.paint(()=>assert.deepEqual(models(),initial));
      live(seconds);
    }
  }
  session.dispose();
});

test('personal time leaves normal cameras, other rides and nonfinite values alone',()=>{
  const scene=new Scene(),parent=new Group(),car=new Group();
  const session=photoSession(scene,{group:parent,bay:{vehicle:car,state:{forward:true}}},{forest:car});
  car.name='coastal-rail-car-0';
  car.position.set(1,2,3);
  parent.add(car);
  parent.position.set(52,6,-40);
  parent.rotation.y=.41;
  scene.add(parent);
  scene.updateMatrixWorld(true);
  const original=position(car);
  for(const mode of ['train','bus','forest']){
    session.set(mode,0,0,0,'passenger');
    session.street={expressSeconds:null};
    session.aim(0,1);
    const normal=camera(session);
    for(const seconds of [null,undefined,NaN,Infinity,0]){
      session.street.expressSeconds=seconds;
      session.aim(0,1);
      const personal=seconds===0 && mode!=='forest';
      if(personal)assert.notDeepEqual(camera(session),normal);
      else assert.deepEqual(camera(session),normal);
      session.paint(()=>{
        const seat=scene.children.at(-1);
        const world=car.getWorldPosition(new Vector3());
        assert.ok(seat.position.distanceTo(world)<1e-8);
        assert.equal(world.distanceTo(new Vector3(...original[0]).applyMatrix4(parent.matrixWorld))>.01,personal);
      });
      assert.deepEqual(position(car),original);
    }
  }
  session.dispose();
});
