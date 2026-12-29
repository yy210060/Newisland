import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,Matrix4,PerspectiveCamera,Raycaster,Vector3} from 'three';
import {groundById,memorialIsland} from '../src/islands.js';
import {shore} from '../src/terrain-shape.js';
import {beachShore} from '../src/beach.js';
import {seaLevel} from '../src/ocean.js';
import {createWalkCamera} from '../src/walk-camera.js';
import {createCoastalLife} from '../src/coastal-life.js';
import {createFishingMarkers} from '../src/fishing-markers.js';
import {fishingSites} from '../src/fishing-sites.js';

const p=new Vector3(),m=new Matrix4();
function location(batch,i){
  batch.getMatrixAt(i,m);
  return p.setFromMatrixPosition(m);
}

function setup(){
  const root=new Group(),markers=createFishingMarkers(root),life=createCoastalLife([]);
  const birds=life.group.getObjectByName('coastal-gulls');
  const fish=life.group.getObjectByName('inshore-shoals');
  const insects=life.group.getObjectByName('garden-pollinators');
  function render(site,t,wet=false,night=false,zoom=4){
    const shore=markers.update(site,site.area);
    life.update(t,site,zoom,night,wet,shore);
    root.updateMatrixWorld();
  }
  return {root,markers,life,birds,fish,insects,render};
}

test('all six shores keep their fish, buoy wake and gliding gull off dry land and clear in portrait',()=>{
  const {root,markers,birds,fish,render}=setup();
  for(const site of fishingSites){
    const banks=Array.from(groundById.values()).filter(g=>Math.hypot(g.x-site.x,g.z-site.z)<g.radius*1.3+14);
    function check(point){
      for(const g of banks){
        const x=point.x-g.x,z=(point.z-g.z)/g.along;
        let r=shore(Math.atan2(z,x),g.radius,g.seed)*1.075;
        if(g.biome==='beach')r=beachShore(r,x,1.075);
        assert.ok(Math.hypot(x,z)>r,site.id+' on '+g.id);
      }
    }
    const camera=new PerspectiveCamera();
    createWalkCamera([]).aim(camera,new Vector3(),.5,site,site.heading,.13,true);
    camera.updateMatrixWorld();
    for(let step=0;step<=52;step++){
      render(site,step*.5);
      const marker=root.children[0],surf=marker.children[0];
      const body=location(birds,0);
      if(step===0||step===52){
        assert.ok(Math.abs(body.y-(seaLevel+2.3))<1e-4);
        assert.ok(Math.hypot(body.x-marker.position.x,body.z-marker.position.z)<1e-4);
      }
      if(step===30)assert.ok(body.y>4);
      if(body.y<2.5)check(body);
      let visible=0;
      for(let i=0;i<30;i+=6){
        const center=location(fish,i);
        check(center);
        assert.ok(center.distanceTo(marker.position)>.84);
        center.project(camera);
        if(Math.abs(center.x)<1&&Math.abs(center.y)<1)visible++;
      }
      assert.ok(visible,site.id);
      const geometry=surf.geometry;
      for(let i=0;i<geometry.attributes.position.count;i+=6){
        p.fromBufferAttribute(geometry.attributes.position,i).applyMatrix4(surf.matrixWorld);
        check(p);
        assert.ok(p.y>seaLevel&&p.y<seaLevel+.09);
      }
    }
  }
  markers.dispose();
});

test('one reusable surf mesh, shared batches, dry-weather butterflies, stable pause and no memorial effects',t=>{
  const {root,life,markers,birds,fish,insects,render}=setup();
  assert.equal(root.children.length,0);
  const beach=fishingSites.find(s=>s.habitat==='sand');
  render(beach,0);
  const surf=root.getObjectByName('buoy-swash');
  const vertex=surf.geometry.attributes.position;
  const release=t.mock.method(surf.geometry,'dispose');
  const freeze=vertex.array.slice();
  const perched=location(birds,0).clone();
  const start=location(fish,0).clone();
  assert.ok(insects.count>=9);
  render(beach,0);
  assert.deepEqual(vertex.array,freeze);
  assert.deepEqual(location(fish,0),start);
  render(beach,12,true);
  assert.ok(!insects.visible);
  assert.deepEqual(location(birds,0),perched);
  assert.notDeepEqual(vertex.array,freeze);
  assert.notDeepEqual(location(fish,0),start);
  render(beach,12,false,true);
  assert.ok(!life.group.visible&&!surf.visible);
  render(beach,12,false,false,1);
  assert.ok(!life.group.visible&&!surf.visible);
  for(const site of fishingSites){
    render(site,1);
    assert.equal(root.getObjectByName('buoy-swash'),surf);
    assert.equal(root.children.length,1);
    assert.equal(life.group.children.length,3);
    assert.equal(surf.material.forceSinglePass,true);
    assert.ok(surf.geometry.index.count/3<=400);
    const triangles=30*fish.geometry.index.count/3+12*birds.geometry.index.count/3+
      9*insects.geometry.index.count/3+surf.geometry.index.count/3;
    assert.ok(triangles<6600);
    for(const batch of life.group.children)assert.ok(batch.count<=batch.instanceMatrix.count);
    assert.deepEqual(new Raycaster().intersectObject(root,true),[]);
  }
  assert.equal(markers.update(memorialIsland,memorialIsland.id),null);
  assert.ok(!root.children[0].visible);
  markers.dispose();
  markers.dispose();
  assert.equal(release.mock.callCount(),1);
  assert.equal(root.children.length,0);
});
