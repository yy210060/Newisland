import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Matrix4,PerspectiveCamera,Vector3} from 'three';
import {streetTrails,streetWalker} from '../src/street-walk.js';
import {regularIslands,okinawa,groundById} from '../src/islands.js';
import {northHill} from '../src/north-hill-site.js';
import {groundHeight,roadPosition} from '../src/okinawa.js';
import {memorialId} from '../src/memorial.js';
import {makeLandmarks} from '../src/models.js';
import {beachHeight} from '../src/beach.js';
import {footPath} from '../src/routes.js';

const trails=streetTrails();

test('camera detours clear the actual porch, posts, gates, railings, shelter and awnings',()=>{
  const marks=makeLandmarks(),w=streetWalker();
  marks.updateMatrixWorld(true);
  const cells=new Map(),key=(x,z)=>Math.floor(x)+1024*Math.floor(z);
  for(const id of ['campus','park','garden','villa','kokusai','hill-lift','yanbaru','hospital','school']){
    w.select(trails.find(t=>t.id===id));
    const n=Math.ceil(w.length/.035);
    for(let i=0;i<=n;i++){
      w.seek(i/n*w.length);
      const k=key(w.feet.x,w.feet.z);
      if(!cells.has(k))cells.set(k,[]);
      for(const height of [.575,1.05])cells.get(k).push({id,p:w.feet.clone().setY(w.feet.y+height)});
    }
  }
  const m=new Matrix4(),inverse=new Matrix4(),bounds=new Box3(),probe=new Vector3();
  let checked=0;
  marks.traverseVisible(mesh=>{
    if(!mesh.isInstancedMesh || mesh.geometry.type!=='BoxGeometry')return;
    mesh.geometry.computeBoundingBox();
    const box=mesh.geometry.boundingBox;
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m);
      m.premultiply(mesh.matrixWorld);
      bounds.copy(box).applyMatrix4(m);
      if(bounds.max.y<1.65)continue;
      for(let x=Math.floor(bounds.min.x);x<=bounds.max.x;x++)for(let z=Math.floor(bounds.min.z);z<=bounds.max.z;z++){
        const samples=cells.get(key(x,z));
        if(!samples)continue;
        checked++;
        inverse.copy(m).invert();
        for(const {id,p} of samples)if(bounds.containsPoint(p)){
          assert.ok(!box.containsPoint(probe.copy(p).applyMatrix4(inverse)),id+' at '+p.toArray());
        }
      }
    }
  });
  assert.ok(checked>0);
});

test('street mode leaves resident paths unchanged, follows the beach crest and avoids the Tideport roadway',()=>{
  const end=footPath('soochow:3','campus',true,false).at(-1);
  const door=end.clone();
  assert.ok(trails.find(t=>t.id==='campus').points.at(-1).z>end.z+.3);
  streetTrails();
  assert.ok(end.equals(door));
  const beach=groundById.get('beach-island'),walker=streetWalker();
  walker.select(trails.find(t=>t.id==='beach'));
  for(let i=0;i<140;i++){
    walker.seek(walker.length-i*.07);
    assert.ok(Math.abs(walker.feet.y-beachHeight(walker.feet.z-beach.z))<.001);
  }
  const road=Array.from({length:512},(_,i)=>roadPosition(i/512));
  walker.select(trails.find(t=>t.id==='kokusai'));
  for(let i=0;i<=120;i++){
    walker.seek(walker.length*i/120);
    const x=walker.feet.x-okinawa.x,z=walker.feet.z-okinawa.z;
    assert.ok(road.every(p=>Math.hypot(p.x-x,p.z-z)>1.5));
    assert.ok(Math.abs(walker.feet.y-groundHeight(x,z))<.14);
  }
});
test('all walking routes have an eye-level view in both directions, all stops are connected and the memorial is excluded',()=>{
  assert.equal(new Set(trails.map(t=>t.id)).size,trails.length);
  assert.equal(trails.filter(t=>t.id.startsWith('station-')).length,9);
  for(const land of regularIslands)assert.ok(trails.some(t=>t.id===land.id));
  const camera=new PerspectiveCamera(),target=new Vector3(),w=streetWalker();
  for(const trail of trails){
    w.select(trail);
    assert.ok(w.length>2);
    const step=w.length/Math.ceil(w.length/.12);
    let previous=w.feet.clone();
    for(let i=0;i*step<w.length;i++){
      w.seek(i*step);
      w.aim(camera,target,.59);
      assert.ok(Math.abs(camera.position.y-w.feet.y-1.05)<1e-6);
      assert.ok(target.distanceTo(camera.position)>2.7);
      assert.notEqual(w.area,memorialId);
      assert.ok(previous.distanceTo(w.feet)<=step+.00001,trail.id);
      previous.copy(w.feet);
    }
    w.seek(Infinity);
    assert.ok(w.feet.distanceTo(trail.points.at(-1))<1e-6);
    w.held.add('back');w.step(1);w.held.clear();
    assert.ok(w.distance<w.length);
    w.seek(-2);
    assert.ok(w.feet.distanceTo(trail.points[0])<1e-6);
  }
});
test('both North Hill trails reach the open bow over the mountain, not the original door on flat ground',()=>{
  for(const id of ['hill-lift','yanbaru']){
    const w=streetWalker();
    w.select(trails.find(t=>t.id===id));
    for(let i=0;i<=100;i++){
      w.seek(w.length*i/100);
      assert.ok(w.feet.y+.18>groundHeight(w.feet.x-okinawa.x,w.feet.z-okinawa.z),id+' '+i);
    }
    assert.ok(w.feet.distanceTo(new Vector3(...northHill.eye).sub(new Vector3(0,1.09,0)))<1e-6);
    assert.equal(w.hillRide,id==='hill-lift'?1:null);
  }
});
