import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { addShallows } from '../src/terrain.js';
import { groundById } from '../src/islands.js';
import { waterEntry } from '../src/beach.js';
import { createOcean, seaLevel } from '../src/ocean.js';
import { makeOffshoreTraffic } from '../src/offshore.js';
import { makeInshoreWake, poseInshoreBoat } from '../src/boat-art.js';

test('the sandy bay is covered continuously from the real waterline, with no deep-water gap',()=>{
  const group=new THREE.Group(), {coastMaterial}=createOcean();
  addShallows(group,groundById.get('beach-island'),coastMaterial,seaLevel);
  const shallow=group.getObjectByName('coastal-shallows');
  const ray=new THREE.Raycaster(new THREE.Vector3(0,2,0),new THREE.Vector3(0,-1,0));
  for (let x=-3;x<=3;x+=.25) {
    let previous=0;
    for (let z=waterEntry;z<waterEntry+2;z+=.125) {
      ray.ray.origin.set(x,2,z);
      const hits=[];
      THREE.Mesh.prototype.raycast.call(shallow,ray,hits);
      assert.ok(hits.length && hits[0].uv.y>previous,`missing or folded shelf at ${x},${z}`);
      previous=hits[0].uv.y;
    }
  }
});

test('reef relief is stable, mipmapped and only sampled close to the coast',()=>{
  const ocean=createOcean(), {seabed,seeBottom,time}=ocean.coastMaterial.uniforms;
  const map=seabed.value;
  assert.deepEqual(map.image.data,createOcean().coastMaterial.uniforms.seabed.value.image.data);
  assert.ok(map.generateMipmaps && map.wrapT===THREE.RepeatWrapping);
  const raised=map.image.data.filter((v,i)=>i%4===1 && v>50);
  assert.ok(raised.length>100 && raised.length<map.image.width*map.image.height*.65);
  const camera=new THREE.OrthographicCamera();
  ocean.frame(12,camera,false);
  assert.equal(seeBottom.value,false);
  ocean.frame(0,camera,true);
  assert.equal(seeBottom.value,true);
  assert.equal(time.value,0);
  assert.equal(ocean.mesh.material.uniforms.time,time);
  assert.equal(ocean.coastMaterial.forceSinglePass,true);
});

test('inshore and offshore wakes follow hulls and stop for berthing or reduced motion',()=>{
  const boat=new THREE.Group(), wake=makeInshoreWake();
  boat.position.set(5,0,6);
  boat.rotation.y=.81;
  poseInshoreBoat(boat,wake,14,true,false);
  assert.ok(wake.visible && wake.position.y>seaLevel && !wake.material.depthWrite);
  assert.equal(wake.material.uniforms.time.value,14);
  assert.equal(wake.rotation.y,boat.rotation.y);
  poseInshoreBoat(boat,wake,15,false,false);
  assert.equal(wake.visible,false);
  poseInshoreBoat(boat,wake,16,true,true);
  assert.equal(wake.visible,false);
  const offshore=makeOffshoreTraffic(1);
  const trail=offshore.group.getObjectByName('vessel-wake');
  offshore.update(32,false);
  assert.ok(trail.visible && trail.position.y>seaLevel);
  offshore.update(32,true);
  assert.equal(trail.visible,false);
});

test('submerged rock beds taper back to sand between the island rock shelves', async ()=>{
  const {shelfCover}=await import('../src/tidal-shelves.js');
  const land=groundById.get('environment');
  assert.equal(shelfCover(land.id,40),0);
  assert.equal(shelfCover(land.id,41),1/3);
  assert.equal(shelfCover(land.id,43),1);
  assert.equal(shelfCover(land.id,57),0);
  const group=new THREE.Group();
  addShallows(group,land,createOcean().coastMaterial,seaLevel);
  const {rockiness,uv}=group.children[0].geometry.attributes;
  const n=uv.count/4;
  assert.ok(rockiness.getX(43)>rockiness.getX(40));
  const grade=i=>uv.getY(i+n)-uv.getY(i);
  assert.ok(grade(43)<grade(40));
  for(let i=0;i<n;i++)assert.equal(shelfCover('beach-island',i),0);
});
