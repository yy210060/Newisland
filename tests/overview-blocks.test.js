import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Color,Frustum,Group,InstancedMesh,Matrix4,MeshStandardMaterial,OrthographicCamera,Sphere,Vector3} from 'three';
import {overviewBlocks} from '../src/overview-blocks.js';
import {mobileDistricts} from '../src/mobile-districts.js';
import {pavingQueue} from '../src/paving-queue.js';

function districtMap(){
  const root=new Group(),shape=new BoxGeometry(),paint=new MeshStandardMaterial(),sources=[];
  for(const x of [4,12,91,121]){
    const island=new Group();
    island.position.set(x,.46,-5);
    root.add(island);
    const block=new InstancedMesh(shape,paint,2);
    island.add(block);
    for(let i=0;i<2;i++){
      block.setMatrixAt(i,new Matrix4().makeRotationY(.5*i).setPosition(2,i+.12,3*i));
      block.setColorAt(i,new Color().setRGB(x/125,i,.2));
    }
    block.castShadow=block.receiveShadow=true;
    block.userData.districtBatch=.025;
    block.computeBoundingSphere();
    sources.push(block);
  }
  return {root,sources};
}

test('mobile cells preserve instance transforms and colours, isolate offscreen districts and ignore moving parts',()=>{
  const {root,sources}=districtMap();
  const moving=sources[0].clone();
  moving.userData.sliding=[0];
  root.add(moving);
  const {blocks,sources:packed}=overviewBlocks(root);
  assert.equal(packed.has(moving),false);
  assert.equal(blocks.children.length,2);
  const actual=new Matrix4(),desired=new Matrix4(),volume=new Sphere();
  for (const [i,block] of blocks.children.entries()){
    assert.equal(block.count,4);
    for(let j=0;j<4;j++){
      const original=sources[2*i+Math.floor(j/2)];
      assert.ok(packed.has(original));
      original.getMatrixAt(j%2,desired);
      desired.premultiply(original.matrixWorld);
      block.getMatrixAt(j,actual);
      assert.ok(actual.elements.every((value,k)=>value === Math.fround(desired.elements[k])));
      assert.deepEqual(block.instanceColor.array.slice(3*j,3*j+3),original.instanceColor.array.slice(3*(j%2),3*(j%2)+3));
      volume.copy(original.boundingSphere).applyMatrix4(original.matrixWorld);
      assert.ok(block.boundingSphere.distanceToPoint(volume.center)+volume.radius<1e-5);
    }
  }
});

test('map batching and close-up geometry never draw over each other or hide a source in a room or photograph',()=>{
  const {root,sources}=districtMap();
  const mobile=mobileDistricts(root,new Map(),()=>{});
  const frustum=new Frustum();
  const camera=new OrthographicCamera(-300,300,300,-300,.01,900);
  camera.position.z=300;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const [phone,scale,forced,whole,combined] of [
    [true,1,false,true,true],[true,1,false,false,false],[true,1,true,true,false],
    [true,5,false,true,false],[true,1,false,true,true],[false,1,false,true,false]]){
    mobile(phone,scale,forced,whole);
    const cells=root.getObjectByName('overview-blocks');
    assert.equal(cells.visible,combined);
    for(const mesh of sources){
      assert.equal(mesh.intersectsFrustum(frustum),!combined);
      assert.ok(mesh.visible);
    }
  }
});

test('visible paving is ready before drawing, shortcuts beat idle work and the cache closes once',()=>{
  const jobs=[],drawn=[];
  const queue=pavingQueue(()=>drawn.push('complete'),task=>jobs.push(task));
  for(const [id,x] of [['offscreen',120],['campus',0],['room',-220],['panned',210]]){
    queue.add({id,x,z:0,radius:12},()=>drawn.push(id));
  }
  const camera=new OrthographicCamera(-20,20,20,-20,.1,150);
  camera.position.z=30;
  queue.beforeDraw(camera);
  queue.afterDraw();
  assert.deepEqual(drawn,['campus']);
  queue.ensure('room');
  camera.position.x=210;
  queue.beforeDraw(camera);
  assert.deepEqual(drawn,['campus','room','panned']);
  while(jobs.length)jobs.shift()();
  queue.beforeDraw(camera);
  assert.deepEqual(drawn,['campus','room','panned','offscreen','complete']);
});

test('the two banks of the central archipelago batch together while the ranges stay separate',()=>{
  const {root,sources}=districtMap();
  for(const [i,x] of [-87,87,90,126].entries())sources[i].parent.position.x=x;
  const {blocks}=overviewBlocks(root);
  assert.equal(blocks.children.length,2);
  const matrix=new Matrix4();
  const centres=blocks.children.map(block=>[0,2].map(i=>{
    block.getMatrixAt(i,matrix);
    return matrix.elements[12];
  }));
  assert.deepEqual(centres,[[-85,89],[92,128]]);
});
