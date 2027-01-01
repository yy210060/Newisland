import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Color,Group,InstancedBufferAttribute,InstancedMesh,Matrix4,MeshStandardMaterial,OrthographicCamera,PerspectiveCamera} from 'three';
import {compactBlocks,overviewVisibility} from '../src/overview-visibility.js';

function block(){
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),5);
  const layers=new Uint8Array([2,0,1,3,1]);
  mesh.geometry.setAttribute('facadeLayer',new InstancedBufferAttribute(layers,1));
  for(let i=0;i<5;i++){
    mesh.setMatrixAt(i,new Matrix4().makeTranslation(i,0,-i));
    mesh.setColorAt(i,new Color(i/8,.6,1));
  }
  mesh.computeBoundingSphere();
  return mesh;
}

test('occlusion keeps layer, transform and paint together and restores all original bytes',()=>{
  const a=block(),b=block();
  const streams=m=>[m.instanceMatrix,m.instanceColor,m.geometry.getAttribute('facadeLayer')].map(attr=>attr.array.slice());
  const full=streams(a);
  const restore=compactBlocks(new Map([[a,Uint8Array.of(0,1,0,1,0)],[b,new Uint8Array(5).fill(1)]]));
  assert.equal(a.count,3);
  assert.equal(b.count,0);
  assert.deepEqual([...a.geometry.getAttribute('facadeLayer').array.slice(0,3)],[2,1,1]);
  for(const i of [0,1,2]){
    assert.equal(a.instanceMatrix.array[i*16+12],i*2);
    assert.equal(a.instanceColor.getX(i),i*.25);
  }
  restore();
  assert.deepEqual(streams(a),full);
  assert.deepEqual(streams(b),full);
  assert.equal(a.count,5);
  assert.equal(b.count,5);
});

test('a changed view restores every instance synchronously and never commits an obsolete idle job',()=>{
  const group=new Group(),mesh=block(),jobs=[];
  mesh.setMatrixAt(0,new Matrix4().makeScale(8,8,8));
  for(let i=1;i<5;i++)mesh.setMatrixAt(i,new Matrix4().makeTranslation(i/5,-7,0));
  mesh.computeBoundingSphere();
  group.add(mesh);
  const camera=new OrthographicCamera(-12,12,12,-12,.01,120);
  camera.position.set(0,30,1);
  camera.lookAt(0,0,0);
  let updates=0;
  const show=overviewVisibility(group,()=>updates++,f=>jobs.push(f));
  const drain=()=>{while(jobs.length)jobs.shift()();};
  show(camera);
  assert.ok(jobs.length);
  show(null);
  drain();
  assert.equal(updates,0);
  show(camera);drain();
  assert.equal(updates,1);
  assert.equal(mesh.count,1);
  show(camera);
  assert.equal(jobs.length,0);
  camera.position.set(30,6,0);
  camera.lookAt(0,0,0);
  show(camera);
  assert.equal(mesh.count,5);
  show(new PerspectiveCamera());
  drain();
  assert.equal(updates,1);
  assert.equal(mesh.count,5);
});

test('panning across a cell keeps the edge visible and a changed projection restores clipped neighbours',()=>{
  const group=new Group(),mesh=block(),jobs=[];
  for(const [i,x] of [-20,-4,0,4,20].entries())mesh.setMatrixAt(i,new Matrix4().makeTranslation(x,0,0));
  mesh.computeBoundingSphere();
  group.add(mesh);
  const camera=new OrthographicCamera(-4,4,6,-6,.1,200);
  const aim=x=>{
    camera.position.set(x,30,20);
    camera.lookAt(x,0,0);
  };
  const show=overviewVisibility(group,()=>{},job=>jobs.push(job));
  const drain=()=>{while(jobs.length)jobs.shift()();};
  aim(0);
  show(camera);drain();
  assert.equal(mesh.count,3);
  assert.equal(mesh.instanceMatrix.array[12],-4);
  aim(20);
  show(camera);
  assert.equal(mesh.count,5);
  drain();
  assert.equal(mesh.count,1);
  assert.equal(mesh.instanceMatrix.array[12],20);
  camera.zoom=.15;camera.updateProjectionMatrix();
  show(camera);
  assert.equal(mesh.count,5);
  drain();
  assert.equal(mesh.count,4);
  show(null);
  assert.equal(mesh.count,5);
});

test('render copies take over terrace stairs only while the map is open',async()=>{
  const {Mesh,Frustum}=await import('three');
  const {overviewBlocks}=await import('../src/overview-blocks.js');
  const root=new Group(),terrace=new Mesh(new BoxGeometry(),new MeshStandardMaterial());
  terrace.userData.staticTerrace=true;
  terrace.position.set(2,3,4);
  root.add(terrace);
  const {blocks}=overviewBlocks(root,null,true);
  assert.equal(blocks.children.length,1);
  const camera=new OrthographicCamera(-10,10,10,-10,0,40);
  camera.position.z=12;
  camera.updateMatrixWorld();
  const f=new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  assert.ok(terrace.matrixWorld.equals(blocks.children[0].matrixWorld));
  assert.equal(terrace.intersectsFrustum(f),false);
  blocks.visible=false;
  assert.equal(terrace.intersectsFrustum(f),true);
  assert.equal(terrace.parent,root);
});

test('a pan clips a grove at world planting sites with a full margin for gusts',()=>{
  const group=new Group(),mesh=block(),jobs=[];
  mesh.userData.grove=true;
  mesh.geometry.deleteAttribute('facadeLayer');
  // Tree 3 can still blow into frame. Only the far left and right are safe to skip.
  const offsets=new InstancedBufferAttribute(new Float32Array([-20,0,0, 0,0,0, 0,0,0, 2.9,0,0, 20,0,0]),3);
  mesh.geometry.setAttribute('groveOffset',offsets);
  mesh.boundingSphere.radius=60;
  group.add(mesh);
  const camera=new OrthographicCamera(-5,5,10,-10,.1,150);
  const show=overviewVisibility(group,()=>{},fn=>jobs.push(fn));
  const aim=x=>{
    camera.position.set(x,30,20);
    camera.lookAt(x,0,0);
    show(camera);
    assert.equal(mesh.count,5);
    while(jobs.length)jobs.shift()();
  };
  aim(0);
  assert.equal(mesh.count,3);
  assert.equal(mesh.instanceMatrix.array[12],1);
  assert.ok(Math.abs(offsets.getX(2)-2.9)<1e-5);
  aim(24);
  assert.equal(mesh.count,1);
  assert.equal(offsets.getX(0),20);
  show(null);
  assert.equal(offsets.getX(0),-20);
});
