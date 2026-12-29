import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Raycaster,Vector3} from 'three';
import {groundById} from '../src/islands.js';
import {shore} from '../src/terrain-shape.js';
import {walkStart,nearbyDoor} from '../src/free-walk.js';
import {streetTrails} from '../src/street-walk.js';
import {makeLandmarks} from '../src/models.js';
import {makeBridges} from '../src/bridges.js';
import {makeScooterBridge} from '../src/scooter-bridge.js';
import {createTransit} from '../src/transport.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkCamera} from '../src/walk-camera.js';
import {nearbyStop} from '../src/walk-stops.js';
import {createWalkExhibits} from '../src/walk-exhibits.js';
import {fishingSites,fishingSiteAt} from '../src/fishing-sites.js';
import {createFishingMarkers} from '../src/fishing-markers.js';

const landmarks=makeLandmarks(()=>{},[]);

test('every shoreline can be walked from an existing landing, clear of facility controls',t=>{
  const rails=createWalkRailings([landmarks,makeBridges().group,makeScooterBridge().group,createTransit(()=>{}).infrastructure]);
  const trails=streetTrails();
  let exhibits;
  const ground=createWalkGround(trails,landmarks,(x,y,z,id)=>rails(x,y,z)||exhibits.blocked(x,y,z,id));
  exhibits=createWalkExhibits(landmarks,ground);
  t.after(()=>exhibits.dispose());
  const entries=['harbor','beach','village-hall','kokusai','park','court'];
  assert.equal(fishingSites.length,entries.length);
  assert.equal(new Set(fishingSites.map(s=>s.id)).size,entries.length);
  assert.deepEqual(new Set(fishingSites.map(s=>s.habitat)),new Set(['harbor','reef','sand','offshore']));
  assert.equal(fishingSiteAt(null),null);
  for(const site of fishingSites){
    const {x,y,z,area,id}=site;
    const trail=trails.find(t=>t.island===area&&entries.includes(t.id));
    assert.ok(trail,id);
    const start=ground.safeSpawn(walkStart(trail).point,area);
    const dx=x-start.x,dz=z-start.z;
    const steps=Math.ceil(Math.hypot(dx,dz)/.05);
    let floor=start;
    for(let i=1;i<=steps;i++){
      floor=ground.sample(start.x+dx*i/steps,start.z+dz*i/steps,floor.y,area);
      assert.equal(floor?.area,area,id+' step '+i);
    }
    assert.ok(Math.abs(floor.y-y)<.01,id);
    assert.equal(fishingSiteAt(site),site);
    assert.equal(fishingSiteAt(site,'transitional-justice'),null);
    assert.equal(fishingSiteAt({...site,y:y+1}),null);
    assert.equal(fishingSiteAt({...site,x:x+2}),null);
    exhibits.update(site,area);
    for(let i=-7;i<=7;i++)for(let j=-7;j<=7;j++){
      const px=x+i*.2,pz=z+j*.2;
      const surface=ground.sample(px,pz,y,area);
      if(Math.abs(i)+Math.abs(j)<=1)assert.equal(surface?.area,area,id+' landing '+i+','+j);
      if(!surface)continue;
      const feet={x:px,z:pz,...surface};
      if(fishingSiteAt(feet)!==site)continue;
      assert.ok(!nearbyDoor(feet,area)&&!nearbyStop(feet,area)&&!ground.liftAt(feet),id);
      assert.equal(exhibits.interaction(feet,area),null,id);
    }
  }
});

test('a single offshore marker is visible in portrait framing and removed on leaving the walk',()=>{
  const root=new Group();
  const markers=createFishingMarkers(root);
  for(const site of fishingSites){
    markers.update(site,site.area);
    assert.equal(root.children.length,1);
    const marker=root.children[0];
    assert.equal(marker.visible,true);
    const land=groundById.get(site.area);
    const u=marker.position.x-land.x,v=(marker.position.z-land.z)/land.along;
    assert.ok(Math.hypot(u,v)>shore(Math.atan2(v,u),land.radius,land.seed)*1.08,site.id);
    const target=marker.position.clone();
    target.y+=1.62;
    const district=landmarks.children.find(node=>node.userData.area===site.area);
    const camera=createWalkCamera([district]),view=new PerspectiveCamera();
    camera.aim(view,new Vector3(),.5,site,site.heading,.13,true);
    view.updateMatrixWorld(true);
    const sight=new Raycaster(view.position,target.clone().sub(view.position).normalize(),0,view.position.distanceTo(target));
    const hidden=sight.intersectObject(district,true).some(({object})=>
      object.visible&&object.material?.visible!==false&&!object.userData.nightLight);
    assert.equal(hidden,false,site.id+' marker hidden by scenery');
    const point=target.project(view);
    assert.ok(Math.abs(point.x)<.95&&Math.abs(point.y)<.95,site.id);
    markers.update(null);
    assert.equal(marker.visible,false);
  }
  markers.dispose();
  assert.equal(root.children.length,0);
});
