import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {createGame} from '../src/play/driving.js';
import {driveControl} from '../src/play/drive-control.js';
import {drivingRoute} from '../src/play/driving-routes.js';
import {railPoint} from '../src/rail-geometry.js';
import {stations} from '../src/rail-data.js';
import {stops} from '../src/west-bay.js';
import {nahaGate} from '../src/flight.js';
import {duckStops} from '../src/plaza-ferry.js';

for(const id of ['rail','forest','bus','bus2','scooter','bike','flight','duck','boat']){
  test(id+' uses a continuous route and finishes under resident control in both views',()=>{
    const group=new Group(),view=new PerspectiveCamera(),focus=new Vector3(),p=new Vector3();
    let done=0,actors=0;
    const game=createGame({id,auto:true,group,en:true,actor(i,x,y,z,yaw,pose,strength,scale){
      actors=Math.max(actors,i+1);assert.ok(scale>0&&[x,y,z,yaw].every(Number.isFinite));
    },status(s){assert.ok(s.length<=65);},finish(){done++;}});
    const root=group.getObjectByName('driver-'+id);
    p.copy(root.position);
    for(let n=0;n<6500&&!done;n++){
      game.step(.02);
      assert.ok(root.position.distanceTo(p)<.45);p.copy(root.position);
      if(n%13===0){
        game.aim(view,focus,n%2?.46:1.77,n%2===0);
        assert.ok(view.position.distanceTo(focus)>.1&&view.fov>40&&view.fov<95);
      }
    }
    assert.equal(done,1);
    assert.ok(actors>=(['bike','scooter'].includes(id)?1:2));
    if(id==='flight')assert.ok(p.distanceTo(nahaGate)<.01);
    if(id==='duck')assert.ok(Math.hypot(p.x-duckStops.plaza.board[0],p.z-duckStops.plaza.board[1])<.01);
    if(id==='bus')assert.ok(Math.hypot(p.x-stops[3].x,p.z-stops[3].z)<.01);
    game.dispose();
  });
}
test('train parks at every actual station. Passenger doors lock out throttle',()=>{
  const route=drivingRoute('rail');
  const {s,step}=driveControl(route,{status(){},finish(){}});
  const p=new Vector3(),v=new Vector3();
  for(const [i,stop] of route.stops.entries()){
    route.pose(stop.at,p,v);
    assert.ok(p.distanceTo(railPoint(stations[(i+1)%stations.length].turn))<.001);
    for(let j=0;j<900&&s.stage==='drive';j++)step(.02,{z:1,a:true});
    assert.equal(s.stage,'park');step(.02,{a:true});
    for(let j=0;j<115;j++)step(.02,{z:1});
    assert.equal(s.d,stop.at);assert.equal(s.door,1);
    step(.02,{a:true});for(let j=0;j<35;j++)step(.02);
    assert.equal(s.door,0);
  }
  assert.equal(s.stage,'done');
});
test('steering respects the bridge kerbs and the brake stops a rider',()=>{
  const route=drivingRoute('scooter');
  const {s,step}=driveControl(route,{status(){}});
  for(let i=0;i<60;i++)step(.03,{z:1,x:-1});
  assert.ok(s.offset<0&&s.offset>=-route.lane);
  for(let i=0;i<40;i++)step(.03,{heldB:true});
  assert.equal(s.v,0);
});
test('returning to the street restores the live vehicle and never changes its clock',()=>{
  const live=new Group(),transit={seconds:33,moving:new Map([['plane',live]])};
  const game=createGame({id:'flight',transit,group:new Group(),actor(){},status(){}});
  assert.equal(live.visible,false);game.step(.03,{a:true});
  live.position.set(1,2,3);game.dispose();
  assert.ok(live.visible);assert.equal(transit.seconds,33);
  assert.deepEqual(live.position.toArray(),[1,2,3]);
});
