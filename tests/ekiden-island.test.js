import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Raycaster,Vector3} from 'three';
import {buildHakone} from '../src/ekiden-island.js';
import {hillCourse,hillSide,lakeLoop} from '../src/ekiden-hill.js';

test('a runner and both shoulders clear the terrain, guardrails, gate and buildings',()=>{
  const island=buildHakone();
  island.updateMatrixWorld();
  const probe=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2.04);
  for(const course of [hillCourse(),lakeLoop()]){
    for(let i=0;i<course.length-1;i+=3){
      const centre=course[i].clone().lerp(course[i+1],.5);
      for(const lateral of [-.74,0,.74]){
        probe.ray.origin.copy(centre).addScaledVector(hillSide(course,i),lateral);
        probe.ray.origin.y+=2.01;
        const [hit]=probe.intersectObjects(island.children);
        const here=`sample ${i}, lateral ${lateral}, ${hit?.object.name}`;
        assert.match(hit?.object.name??'',/^hakone-(road|lap)$/,here);
        assert.ok(Math.abs(hit.point.y-centre.y)<.026,here);
      }
    }
  }
  island.userData.dispose();
});

test('Hakone batches its geometry, toggles night without a rebuild and releases its buffers',()=>{
  const scene=new Group(),island=buildHakone();
  scene.add(island);
  const owned=new Set();
  let triangles=0;
  for(const mesh of island.children){
    const g=mesh.geometry;
    triangles+=(g.index?.count??g.attributes.position.count)*(mesh.count??1)/3;
    if(mesh.isInstancedMesh)owned.add(mesh);
    owned.add(g);
    owned.add(mesh.material);
    if(mesh.material.map)owned.add(mesh.material.map);
  }
  assert.ok(triangles<65000,`${triangles} triangles`);
  assert.ok(island.children.length<=13);
  const lights=island.getObjectByName('hakone-beam-lit');
  const day=lights.material.emissive.clone();
  const road=island.getObjectByName('hakone-road').geometry;
  const deck=road.getAttribute('color'),morning=deck.array.slice();
  island.userData.setNight(true);
  assert.ok(lights.material.emissive.r>day.r+1);
  assert.ok(deck.array.some((v,i)=>v>morning[i]+.5));
  island.userData.setNight(false);
  assert.ok(road.getAttribute('color')===deck);
  assert.deepEqual(deck.array,morning);
  assert.ok(lights.material.emissive.equals(day));
  for(const entry of owned)entry.addEventListener('dispose',()=>owned.delete(entry));
  island.userData.dispose();
  assert.equal(owned.size,0);
  assert.equal(scene.children.length,0);
  assert.equal(island.children.length,0);
});
