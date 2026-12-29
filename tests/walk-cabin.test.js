import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Raycaster,Scene,Vector3} from 'three';
import {photoSession} from '../src/photo-session.js';
import {journey} from '../src/walk-ride.js';
import {walkCabin,seatKeys,seatPosition,exitDuration} from '../src/walk-cabin.js';
import {cars} from '../src/passenger-cabin.js';
import {walkStops} from '../src/walk-stops.js';
import {stations} from '../src/rail-data.js';
import {poseCoastalCar} from '../src/transport.js';
import {calls} from '../src/west-bay-service.js';
import {westPosition} from '../src/west-bay-position.js';
import {roadY} from '../src/west-bay.js';

function ride(kind,trip){
  const scene=new Scene(),group=new Group(),car=new Group();
  car.name='coastal-rail-car-0';
  group.add(car);
  scene.add(group);
  const session=photoSession(scene,{group,bay:{vehicle:car}});
  const cabin=walkCabin(trip);
  session.street={onBoard:true,cabin};
  session.set(kind,0,0,0,'passenger');
  function at(seconds){
    trip.step(seconds);
    session.aim(seconds,.55);
    return car.worldToLocal(session.view.position.clone());
  }
  return {scene,car,cabin,session,at};
}

test('all public platforms board the near side through a real gap and close it for travel',()=>{
  for(const {kind,index,point} of walkStops){
    const when=kind==='train'?stations[index].arrival:calls.find(c=>c.stop===index).arrive;
    const trip=journey({kind,index},null,when);
    const {board,depart}=trip.state;
    trip.step(board);
    const {scene,car,session,at}=ride(kind,trip);
    if(kind==='train')poseCoastalCar(car,stations[index].turn,0);
    else{
      const bus=westPosition(board);
      car.position.set(bus.x,roadY,bus.z);
      car.rotation.y=bus.yaw;
    }
    const initial=at(board),side=Math.sign(car.worldToLocal(point.clone()).x);
    assert.ok(initial.x*side>cars[kind].x);
    // A ray crosses the lower part of the doorway. The fixed siding and
    // handrails must leave that aperture clear through the whole crossing.
    const origin=car.localToWorld(new Vector3(side*(cars[kind].x+.14),cars[kind].floor+.1,initial.z+.045));
    const ray=new Raycaster(origin,new Vector3(-side,0,0).transformDirection(car.matrixWorld),0,.28);
    const blocked=expectedPlate=>session.paint(()=>{
      const shell=scene.getObjectByName(kind+'-passenger-cabin');
      shell.updateMatrixWorld(true);
      const plate=shell.getObjectByName('walk-boarding-plate');
      assert.equal(plate.visible,expectedPlate);
      if(expectedPlate){
        const edge=car.worldToLocal(plate.localToWorld(new Vector3(side*.5,0,0)));
        assert.ok(Math.abs(Math.abs(edge.x-initial.x)-.21)<1e-6);
        assert.ok(Math.abs(edge.y+.009+cars[kind].eye-cars[kind].floor-initial.y)<1e-6);
      }
      return ray.intersectObject(shell,true).length>0;
    });
    assert.equal(blocked(true),false);
    assert.ok(Math.abs(at(board+1).x)<.001);
    at(depart);
    assert.equal(blocked(false),true,kind+index);
    assert.equal(car.visible,true);
    session.dispose();
  }
});

for(const kind of ['train','bus']){
  const start=kind==='train'?0:calls[0].arrive;
  test(kind+' seat switches stay in the moving car, then a real exit and sightseeing reset',()=>{
    const trip=journey({kind,index:0},1,start);
    const {board,depart,arrive}=trip.state;
    trip.step(board);
    const {scene,car,cabin,session,at}=ride(kind,trip);
    at(depart);
    const positions=new Set();
    for(const [i,key] of seatKeys.entries()){
      cabin.select(key);
      car.position.set(15+i,3,-40);
      car.rotation.y=i*.81;
      const time=depart+(i+1)*1.1;
      const p=at(time);
      const {x,y,z}=seatPosition(kind,key);
      assert.ok(new Vector3(x,y,z).distanceTo(p)<1e-8);
      positions.add([x,y,z].join());
      session.turn(90,15,'passenger');
      assert.ok(at(time).distanceTo(p)<1e-8);
      session.turn(0,0,'passenger');
    }
    assert.equal(positions.size,5);
    const threshold=at(arrive);
    assert.ok(Math.abs(threshold.x)<1e-8);
    const exit=at(arrive+exitDuration);
    assert.ok(Math.abs(exit.x)>cars[kind].x);
    assert.ok(Math.abs(exit.z-threshold.z)<1e-8);
    session.street=null;
    session.set(kind,0,0,0,'passenger');
    at(arrive+1);
    session.paint(()=>{
      assert.equal(scene.getObjectByName('walk-cabin-doors'),undefined);
      assert.equal(scene.getObjectByName(kind+'-passenger-cabin').children.length,2);
    });
    session.dispose();
  });
  test(kind+' stop request holds for express, dropped frames and reduced motion',()=>{
    for(const express of [false,true])for(const instant of [false,true]){
      const trip=journey({kind,index:0},3,start);
      assert.equal(trip.requestStop(),false);
      if(express)trip.skipWait(start);
      else trip.step(trip.state.board);
      assert.equal(trip.requestStop(),true);
      assert.equal(trip.requestStop(),false);
      assert.equal(trip.state.destination,1);
      assert.equal(trip.step(start-10).phase,'boarding');
      const arrived=trip.step(instant?start-10:start+400,instant);
      assert.equal(arrived.phase,'arrived');
      assert.equal(arrived.to,1);
      assert.equal(arrived.destination,1);
      if(!instant)assert.ok(trip.exitTime>exitDuration);
    }
  });
}
