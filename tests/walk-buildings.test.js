import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,CylinderGeometry,Group,InstancedMesh,Matrix4,Mesh,MeshBasicMaterial,Vector3} from 'three';
import {obstructed} from '../src/walk-buildings.js';
import {createWalkGround} from '../src/walk-ground.js';
import {bridgePath} from '../src/bridges.js';

test('a rotated glass wing blocks its actual width, leaving both unused corners open',()=>{
  const group=new Group();
  group.position.set(4,0,7);
  group.rotation.y=Math.PI/4;
  const glass=new Mesh(new BoxGeometry(7,2,.05),new MeshBasicMaterial({transparent:true,opacity:.25}));
  glass.position.y=2.65;
  group.add(glass);
  assert.ok(obstructed(group,'test',5,1.65,6));
  assert.ok(!obstructed(group,'test',5,1.65,8));
  assert.ok(!obstructed(group,'test',5,3.65,6));
});

test('one sliding panel never disables its fixed jamb or an attached side wall',()=>{
  const group=new Group(), batch=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial(),2);
  batch.userData.sliding=[{index:0}];
  batch.setMatrixAt(0,new Matrix4().makeScale(1,1.5,.1).setPosition(0,2.4,0));
  batch.setMatrixAt(1,new Matrix4().makeScale(4.6,2,.1).setPosition(3,2.65,0));
  group.add(batch);
  assert.ok(!obstructed(group,'test',0,1.65,0));
  assert.ok(obstructed(group,'test',3,1.65,0));
});

test('round columns and angled braces do not fill in a passage with their bounding boxes',()=>{
  const group=new Group();
  const column=new Mesh(new CylinderGeometry(.3,.3,2));
  const brace=new Mesh(new BoxGeometry(.1,.1,5));
  column.position.set(0,2.65,0);
  brace.position.set(3,3.3,0);
  brace.rotation.x=Math.PI/4;
  group.add(column,brace);
  assert.ok(obstructed(group,'test',.3,1.65,0));
  assert.ok(!obstructed(group,'test',.35,1.65,.35));
  assert.ok(!obstructed(group,'test',3,1.65,-1));
  assert.ok(obstructed(group,'test',3,1.65,1));
});

test('rail checks receive the chosen deck height and an obstructed jump moves to a clear point nearby',()=>{
  const [base,top]=bridgePath('housing','housing-services-island');
  const rail=(x,y,z,area)=>area==='housing' && y>2 && Math.hypot(x-top.x,z-top.z)<.19;
  const ground=createWalkGround([],null,rail);
  assert.equal(ground.sample(top.x,top.z,top.y,'housing'),null);
  assert.equal(ground.sample(base.x,base.z,base.y,'housing')?.y,base.y);
  const p=ground.safeSpawn(top,'housing');
  assert.ok(!rail(p.x,p.y,p.z,p.area));
  assert.ok(new Vector3(p.x,p.y,p.z).distanceTo(top)<.6);
});
