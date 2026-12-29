import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Scene,Vector3} from 'three';
import {photoSession} from '../src/photo-session.js';
import {railFrame,tunnel} from '../src/rail-geometry.js';
import {westPosition} from '../src/west-bay-position.js';
import {westPeriod} from '../src/west-bay-service.js';

function ride(mode){
  const scene=new Scene(),group=new Group(),car=new Group();
  car.name='coastal-rail-car-0';
  car.position.set(10,3,-8);
  group.rotation.y=.8;
  group.position.set(95,0,23);
  group.add(car);
  scene.add(group);
  const bay={vehicle:car,state:{forward:true}};
  return {scene,car,group,bay,session:photoSession(scene,{group,bay},{cable:car,forest:car})};
}

for(const mode of ['train','bus','cable','forest']){
  test(mode+' cockpit remains ahead when turning, passenger can turn 360° and stays in the same seat',()=>{
    const {scene,car,bay,group,session}=ride(mode);
    const {view,focus}=session;
    const geometry=new Set(),materials=new Set();
    let releases=0;
    for(const seat of ['driver','passenger']){
      session.set(mode,0,0,0,seat);
      session.aim(4,1.8);
      const eye=view.position.clone(),front=view.getWorldDirection(new Vector3());
      const pos=session.paint(()=>{
        const frame=scene.children[1];
        frame.traverse(node=>{
          if(!node.isMesh)return;
          geometry.add(node.geometry);
          materials.add(node.material);
          for(const resource of [node.geometry,node.material])resource.addEventListener('dispose',()=>releases++);
        });
        return frame.position.clone();
      });
      for(const yaw of [-360,-180,-90,0,90,180,270,360]){
        session.turn(yaw);
        session.aim(4,1.8);
        const dir=view.getWorldDirection(new Vector3());
        assert.ok(eye.distanceTo(view.position)<1e-8);
        assert.ok(Math.abs(dir.dot(front)-Math.cos(yaw*Math.PI/180))<.09);
        assert.ok(focus.clone().project(view).length()<1);
        assert.throws(()=>session.paint(()=>{
          assert.equal(car.visible,false);
          assert.ok(pos.distanceTo(scene.children[1].position)<1e-8);
          throw Error('aborted capture');
        }),/aborted capture/);
        assert.equal(car.visible,true);
        assert.deepEqual(scene.children,[group]);
      }
      if(seat==='passenger'){
        bay.state.forward=false;
        session.turn(0,32);
        session.aim(4,.49);
        assert.ok(eye.distanceTo(view.position)<1e-8);
        assert.ok(view.getWorldDirection(new Vector3()).y>0);
      }
    }
    session.turn(30,0,'chase');
    session.aim(6,1.6);
    session.paint(()=>{assert.equal(car.visible,true);assert.deepEqual(scene.children,[group]);});
    session.set('aerial',0,7);
    session.aim(7,1.7);
    session.paint(()=>assert.deepEqual(scene.children,[group]));
    session.dispose();session.dispose();
    assert.equal(geometry.size,3);
    assert.equal(releases,geometry.size+materials.size);
  });

  test(mode+' exterior orbit frames the vehicle at low and high angles in portrait and landscape',()=>{
    const {session,car,bay}=ride(mode);
    const {view,focus}=session;
    session.set(mode,0,0,0,'chase');
    const x=mode==='bus'?.61:.43;
    const z=mode==='bus'?1.72:mode==='cable'?.36:1.21;
    const center=mode==='cable'?-.72:.60;
    for(let i=0;i<120;i++){
      if(mode==='train'){
        const {position,forward}=railFrame(tunnel.start+(tunnel.end-tunnel.start)*i/120);
        car.position.copy(position);
        car.rotation.set(-Math.asin(forward.y),Math.atan2(forward.x,forward.z),0,'YXZ');
      }else if(mode==='bus'){
        const {x,z,yaw,roll,forward}=westPosition(i/120*westPeriod);
        car.position.set(x,1.53,z);
        car.rotation.set(0,yaw,roll,'YXZ');
        bay.state.forward=forward;
      }
      const yaw=i*3;
      for(const aspect of [.46,1.9])for(const pitch of [-58,0,58]){
        session.turn(yaw,pitch);
        session.aim(i,aspect);
        assert.ok(view.near>0 && view.position.y>focus.y);
        for(const dx of [-x,x])for(const dy of [-.51,.51])for(const dz of [-z,z]){
          const p=new Vector3(dx,center+dy,dz).applyMatrix4(car.matrixWorld).project(view);
          assert.ok(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<1);
        }
      }
    }
    session.dispose();
  });
}

test('a rear orbit keeps the complete length of the coupled train beyond the cut plane',()=>{
  for(const mode of ['forest','train']){
    const {session,car}=ride(mode);
    session.set(mode,0,0,0,'chase');
    for(let yaw=0;yaw<360;yaw+=6){
      session.turn(yaw);
      session.aim(1,.46);
      const tail=mode==='forest'?2.69:5.28;
      for(const x of [-.41,.41])for(const y of [.1,1.08]){
        const point=new Vector3(x,y,-tail-1.2).applyMatrix4(car.matrixWorld).project(session.view);
        assert.ok(point.z>=-1,'the rear wall must not be clipped');
      }
    }
    session.dispose();
  }
});

test('only an obstructed exterior view sections the tunnel, restoring the wall after capture or failure',async()=>{
  const {createTransit}=await import('../src/transport.js');
  const scene=new Scene(),transit=createTransit();
  scene.add(transit.group,transit.infrastructure);
  const arch=transit.infrastructure.getObjectByName('coastal-rail-tunnel');
  const session=photoSession(scene,transit);
  const materials=()=>arch.children.map(x=>x.material);
  const original=materials();
  session.set('train',-104,0,0,'chase');
  transit.update(0);
  session.aim(0,1.7);
  session.paint(()=>assert.deepEqual(materials(),original));
  transit.update(153.8);
  session.aim(153.8,1.7);
  let released=0;
  assert.throws(()=>session.paint(()=>{
    for(const [i,mat] of materials().entries()){
      assert.notEqual(mat,original[i]);
      mat.addEventListener('dispose',()=>released++);
    }
    throw Error('cancelled');
  }),/cancelled/);
  assert.deepEqual(materials(),original);
  session.turn(0,0,'driver');
  session.aim(153.8,1.7);
  session.paint(()=>assert.deepEqual(materials(),original));
  session.dispose();
  assert.equal(released,original.length);
});
