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

test('desktop can opt into static cells without mobile terrain or overriding another visibility policy',()=>{
  const {root,sources}=districtMap();
  const protectedSource=sources[2],custom=()=>true;
  protectedSource.intersectsFrustum=custom;
  const terrain=new Group(),surface=sources[0].clone();
  surface.geometry=surface.geometry.clone();
  surface.geometry.userData.tidalStart=0;
  const full=surface.geometry;
  terrain.add(surface);
  const pending=[];
  const select=mobileDistricts(root,new Map([['terrain',terrain]]),()=>{},job=>pending.push(job));
  const frustum=new Frustum();
  const camera=new OrthographicCamera(-300,300,300,-300,.01,900);
  camera.position.z=300;
  camera.updateMatrixWorld();
  frustum.setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  for(const [phone,scale,forced,whole,desktop,packed] of [
    [false,1,false,true,true,true],[false,1.3,false,true,true,false],
    [false,1,true,true,true,false],[false,1,false,false,true,false],
    [true,3,false,true,false,false],[false,1,false,true,true,true],
    [false,1,false,true,false,false]
  ]){
    select(phone,scale,forced,whole,desktop);
    assert.equal(surface.geometry,full);
    assert.equal(pending.length,0);
    assert.equal(protectedSource.intersectsFrustum,custom);
    const cells=root.getObjectByName('overview-blocks');
    assert.equal(cells.visible,packed);
    // The cell with the custom source now has only one eligible member.
    assert.equal(cells.children.length,1);
    const visible=[];
    root.traverseVisible(mesh=>{
      if(mesh.isInstancedMesh&&mesh.intersectsFrustum(frustum))visible.push(mesh);
    });
    assert.equal(visible.reduce((n,m)=>n+m.count,0),8);
    assert.equal(visible.length,packed?3:4);
    if(!phone)assert.ok(!Object.hasOwn(sources[3],'intersectsFrustum'));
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
