import {Group,Vector3,Euler} from 'three';
import {trainState} from './rail-geometry.js';
import {poseCoastalCar} from './transport.js';
import {westPosition} from './west-bay-position.js';
import {roadY} from './west-bay.js';

// A detached camera anchor keeps route, crowd and culling updates on the
// public clock. Only the synchronous render sees the visitor's vehicle pose.
export function expressView(mode,vehicle,transit){
  const bus=mode==='bus';
  const anchor=new Group(),parent=new Group();
  parent.matrixAutoUpdate=false;
  parent.add(anchor);
  const cars=[vehicle];
  if(!bus)for(let i=1;i<3;i++){
    const car=transit.group.getObjectByName('coastal-rail-car-'+i);
    if(car)cars.push(car);
  }
  const saved=cars.map(()=>({position:new Vector3(),rotation:new Euler()}));
  let service;
  function seek(seconds){
    if(bus){
      service=westPosition(seconds);
      anchor.position.set(service.x,roadY,service.z);
      anchor.rotation.set(0,service.yaw,transit.bay.reduced?0:service.roll,'YXZ');
      anchor.userData.forward=service.forward;
    }else{
      service=trainState(seconds);
      poseCoastalCar(anchor,service.turn,0);
    }
    anchor.scale.copy(vehicle.scale);
    if(vehicle.parent){
      vehicle.parent.updateWorldMatrix(true,false);
      parent.matrix.copy(vehicle.parent.matrixWorld);
    }else parent.matrix.identity();
    parent.matrixWorldNeedsUpdate=true;
    return anchor;
  }
  function paint(draw){
    if(bus && transit.bay.paintVehicleAt)return transit.bay.paintVehicleAt(service,draw);
    for(const [i,car] of cars.entries()){
      saved[i].position.copy(car.position);
      saved[i].rotation.copy(car.rotation);
    }
    try{
      for(const [i,car] of cars.entries()){
        if(i===0){
          car.position.copy(anchor.position);
          car.rotation.copy(anchor.rotation);
        }else poseCoastalCar(car,service.turn,i);
        car.updateWorldMatrix(true,true);
      }
      return draw();
    }finally{
      for(const [i,car] of cars.entries()){
        car.position.copy(saved[i].position);
        car.rotation.copy(saved[i].rotation);
        car.updateWorldMatrix(true,true);
      }
    }
  }
  return {seek,paint};
}
