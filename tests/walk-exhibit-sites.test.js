import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Raycaster,Vector3} from 'three';
import {createWalkCamera} from '../src/walk-camera.js';
import {regularIslands,groundById} from '../src/islands.js';
import {layoutConstraints,districtPlots} from '../src/district-layout.js';
import {overlapsCorridor} from '../src/street-layout.js';
import {ateliers} from '../src/district-ateliers.js';
import {mainWalks} from '../src/scene-main-routes.js';
import {observationPlots} from '../src/city-observations.js';
import {urbanPlots} from '../src/city-beautification.js';
import {walkStart,nearbyDoor} from '../src/free-walk.js';
import {streetTrails} from '../src/street-walk.js';
import {makeLandmarks} from '../src/models.js';
import {makeBridges} from '../src/bridges.js';
import {makeScooterBridge} from '../src/scooter-bridge.js';
import {createTransit} from '../src/transport.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {createWalkGround} from '../src/walk-ground.js';
import {nearbyStop} from '../src/walk-stops.js';
import {createWalkExhibits} from '../src/walk-exhibits.js';
import {exhibitSites} from '../src/walk-exhibit-sites.js';

const posts=[];
const landmarks=makeLandmarks(()=>{},posts);
const trails=streetTrails();

test('one exhibit per teaching island, clear of public routes, staff, lamps and existing installations',()=>{
  assert.deepEqual(exhibitSites.map(s=>s.id).sort(),regularIslands.map(s=>s.id).sort());
  for(const {id,x,z,heading} of exhibitSites){
    const land=groundById.get(id),u=Math.sin(heading),v=Math.cos(heading);
    const dx=x-land.x,dz=z-land.z;
    const {boxes,protectedRoutes}=layoutConstraints(land);
    boxes.push(ateliers[id],districtPlots[id]);
    if(observationPlots[id])boxes.push(observationPlots[id]);
    for(const p of [...urbanPlots[id],...posts.filter(p=>p.island===id)])boxes.push([...p.local,...p.size]);
    for(const [,path] of mainWalks[id]){
      for(let i=1;i<path.length;i++)protectedRoutes.push({line:[path[i-1],path[i]],width:.78});
    }
    // Include a margin beyond the full 1.15 x .56 model in both poses.
    const foot=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>
      [dx+a*v*.61+b*u*.32,dz-a*u*.61+b*v*.32]);
    for(const route of protectedRoutes)assert.ok(!overlapsCorridor(foot,route),id+' '+JSON.stringify(route));
    for(const [bx,bz,w,d] of boxes)assert.ok(
      Math.abs(dx-bx)>w/2+Math.abs(v)*.61+Math.abs(u)*.32 ||
      Math.abs(dz-bz)>d/2+Math.abs(u)*.61+Math.abs(v)*.32,id+' overlaps a reserved plot');
  }
});

test('each exhibit is reachable on foot from its island shortcut, with a free approach in front',t=>{
  const rails=createWalkRailings([landmarks,makeBridges().group,makeScooterBridge().group,createTransit(()=>{}).infrastructure]);
  let exhibits;
  const ground=createWalkGround(trails,landmarks,(x,y,z,id)=>rails(x,y,z)||exhibits.blocked(x,y,z,id));
  exhibits=createWalkExhibits(landmarks,ground);
  t.after(()=>exhibits.dispose());
  for(const {id,x,y,z,heading} of exhibitSites){
    const trail=trails.find(t=>t.id===(id==='soochow'?'campus':id));
    const start=walkStart(trail),origin=ground.safeSpawn(start.point,id);
    // The default over-the-shoulder view also needs a clear line of
    // sight at mobile portrait width, before the visitor turns the camera.
    const district=landmarks.children.find(node=>node.userData.area===id);
    const camera=createWalkCamera([district]),view=new PerspectiveCamera();
    camera.aim(view,new Vector3(),.5,origin,start.heading,start.pitch??0,true);
    view.updateMatrixWorld(true);
    const target=new Vector3(x,y+1,z),screen=target.clone().project(view);
    assert.ok(Math.abs(screen.x)<.95&&Math.abs(screen.y)<.95,id+' outside portrait view');
    const sight=new Raycaster(view.position,target.clone().sub(view.position).normalize(),0,view.position.distanceTo(target));
    const hidden=sight.intersectObject(district,true).some(({object})=>
      object.visible&&object.material?.visible!==false&&!object.userData.nightLight);
    assert.equal(hidden,false,id+' hidden by scenery');
    const u=Math.sin(heading),v=Math.cos(heading);
    const dx=x+u*1.45-origin.x,dz=z+v*1.45-origin.z;
    const steps=Math.ceil(Math.hypot(dx,dz)/.05);
    let floor=origin;
    for(let i=1;i<=steps;i++){
      floor=ground.sample(origin.x+dx*i/steps,origin.z+dz*i/steps,floor.y,id);
      assert.equal(floor?.area,id,id+' step '+i);
    }
    for(const offset of [-.3,0,.3]){
      const p={x:x+u*1.45+v*offset,y,z:z+v*1.45-u*offset};
      const step=ground.sample(p.x,p.z,floor.y,id);
      assert.equal(step?.area,id,id);
      p.y=step.y;
      exhibits.update(p,id);
      assert.equal(exhibits.interaction(p,id)?.id,'exhibit-'+id,id);
      assert.ok(!ground.liftAt(p)&&!nearbyStop(p,id)&&!nearbyDoor(p,id),id);
    }
    assert.equal(ground.sample(x,z,y,id),null,id+' base is solid');
  }
});
