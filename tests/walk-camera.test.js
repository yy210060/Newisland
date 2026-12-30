import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Group,InstancedMesh,LineCurve3,Matrix4,Mesh,MeshBasicMaterial,PerspectiveCamera,TubeGeometry,Vector3} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createWalkCamera} from '../src/walk-camera.js';
import {makeLandmarks} from '../src/models.js';
import {createTransit} from '../src/transport.js';
import {gateZ} from '../src/entrances.js';
import {groundById} from '../src/islands.js';

function cameraAt(roots=[],ground,indoors,roomClip){
  const controller=createWalkCamera(roots,ground,indoors,roomClip);
  const eye=new PerspectiveCamera(),target=new Vector3(),feet=new Vector3();
  const aim=({heading=0,pitch=0,aspect=1.6,third=true,dt=1/60,reduced=false}={})=>{
    const original=feet.clone();
    const visible=controller.aim(eye,target,aspect,feet,heading,pitch,third,dt,reduced);
    eye.updateMatrixWorld();
    assert.ok(eye.position.toArray().every(Number.isFinite));
    assert.deepEqual(feet,original);
    return visible;
  };
  return {eye,target,feet,aim,reset:controller.reset};
}

test('an abrupt entry eases the lens and shoulder, settles, and leaves no work after exiting',()=>{
  for(const aspect of [.44,1.63]){
    const samples=[];
    for(const fps of [20,60]){
      let inside=false,updates=0;
      const {aim,eye,feet}=cameraAt([],undefined,()=>Number(inside));
      const step=()=>aim({aspect,dt:1/fps});
      const project=eye.updateProjectionMatrix.bind(eye);
      eye.updateProjectionMatrix=()=>{updates++;project();};
      const anchor=feet.clone().setY(1.05);
      assert.ok(step());
      const street=eye.fov,arm=eye.position.distanceTo(anchor);
      inside=true;
      step();
      assert.ok(eye.fov>street && eye.fov<street+5.1);
      assert.ok(eye.position.distanceTo(anchor)<arm && eye.position.distanceTo(anchor)>arm-.5);
      for(let i=1;i<fps/5;i++)step();
      samples.push(eye.fov);
      for(let i=0;i<fps;i++)step();
      assert.equal(eye.fov,street+10);
      inside=false;
      step();
      assert.ok(eye.fov>street+4.9 && eye.fov<street+10);
      for(let i=0;i<2*fps;i++)step();
      assert.equal(eye.fov,street);
      assert.ok(Math.abs(eye.position.distanceTo(anchor)-arm)<1e-7);
      const settled=updates;
      for(let i=0;i<fps;i++)step();
      assert.equal(updates,settled);
    }
    assert.ok(Math.abs(samples[0]-samples[1])<1e-8);
  }
});

test('a closing doorway cannot trap the lens behind a wall or snap the pitch to eye level',()=>{
  let limit=4;
  const {aim,eye,feet,reset}=cameraAt([],undefined,undefined,(_p,_d,arm)=>Math.min(arm,limit));
  const anchor=feet.clone().setY(1.05),forward=new Vector3();
  assert.ok(aim());
  assert.equal(eye.fov,56);
  const pitch=eye.getWorldDirection(forward).y;
  limit=.15;
  assert.equal(aim(),false);
  assert.ok(eye.position.equals(anchor));
  assert.ok(eye.fov>56 && eye.fov<59);
  assert.ok(Math.abs(eye.getWorldDirection(forward).y-pitch)<.09);
  for(let i=0;i<60;i++)aim();
  assert.equal(eye.fov,67);
  assert.ok(Math.abs(eye.getWorldDirection(forward).y)<1e-7);
  limit=1.96;
  let previous=eye.position.clone();
  for(let i=0;i<70;i++){
    aim();
    assert.ok(eye.position.distanceTo(anchor)<=limit+1e-7);
    assert.ok(eye.position.distanceTo(previous)<.4);
    previous.copy(eye.position);
  }
  assert.ok(aim());
  assert.equal(eye.fov,56);
  limit=.15;
  assert.equal(aim({reduced:true}),false);
  assert.equal(eye.fov,67);
  limit=4;
  assert.ok(aim({reduced:true}));
  assert.equal(eye.fov,56);
  limit=.15;
  aim();
  reset();
  limit=4;
  assert.ok(aim());
  assert.ok(eye.position.distanceTo(anchor)>3);
});

test('switching views preserves the eye bearing, feet and a visible body on phones and desktops',()=>{
  const {aim,eye,feet,target}=cameraAt();
  feet.set(23.1,2.73,-12.9);
  for(const aspect of [.37,.63,1,1.62,2.45])for(const heading of [0,.7,-.55,Math.PI,2*Math.PI]){
    assert.equal(aim({third:false,heading,aspect}),false);
    const forward=new Vector3(Math.sin(heading),0,-Math.cos(heading));
    assert.ok(eye.getWorldDirection(new Vector3()).distanceTo(forward)<1e-8);
    assert.ok(Math.abs(eye.position.y-feet.y-1.05)<1e-8);
    assert.ok(aim({heading,aspect}));
    assert.ok(eye.position.distanceTo(target)>2.9);
    assert.ok(eye.getWorldDirection(new Vector3()).setY(0).normalize().distanceTo(forward)<1e-8);
    for(const h of [0,1.35]){
      const clip=feet.clone().setY(feet.y+h).project(eye);
      assert.ok(Math.abs(clip.x)<.01 && Math.abs(clip.y)<.65 && Math.abs(clip.z)<1);
    }
  }
});

test('the arm retracts before a wall and eases out without delay in reduced motion or after a jump',()=>{
  const wall=new Mesh(new BoxGeometry(6,4,.2),new MeshBasicMaterial());
  wall.position.set(0,1.5,2);
  const {aim,eye,target,feet,reset}=cameraAt([wall]);
  assert.ok(aim());
  assert.ok(eye.position.z>1.5 && eye.position.z<1.89);
  feet.z=1.38;
  assert.equal(aim(),false);
  assert.equal(eye.position.z,feet.z);
  feet.z=-5;
  aim();
  assert.ok(eye.position.distanceTo(feet)<1.25);
  for(let i=0;i<35;i++)aim();
  assert.ok(eye.position.distanceTo(target)>3);
  feet.z=1.38;
  assert.equal(aim(),false);
  feet.z=-5;
  assert.ok(aim({reduced:true}));
  assert.ok(eye.position.distanceTo(target)>3);
  feet.z=1.38;
  assert.equal(aim(),false);
  feet.z=-5;
  reset();
  assert.ok(aim());
});

test('static instance transforms, thin shoulder obstructions and hidden effects are handled locally',()=>{
  const group=new Group();
  group.position.set(5,0,-8);
  const posts=new InstancedMesh(new BoxGeometry(.08,4,.14),new MeshBasicMaterial(),2);
  posts.setMatrixAt(0,new Matrix4().makeRotationY(.6).setPosition(.12,1.5,1.56));
  posts.setMatrixAt(1,new Matrix4().makeTranslation(-1,1.5,-1));
  let transforms=0;
  const matrixAt=posts.getMatrixAt.bind(posts);
  posts.getMatrixAt=(index,target)=>{transforms++;return matrixAt(index,target);};
  const proxy=new Mesh(new BoxGeometry(5,5,5),new MeshBasicMaterial({visible:false}));
  group.add(posts,proxy);
  const {aim,eye,feet}=cameraAt([group]);
  feet.copy(group.position);
  assert.equal(aim({third:false}),false);
  assert.equal(transforms,0);
  assert.ok(aim());
  assert.ok(eye.position.z-feet.z<1.5);
  const first=transforms;
  for(let i=0;i<30;i++)aim();
  assert.equal(transforms,first);
  assert.ok(aim({heading:Math.PI,reduced:true}));
  assert.ok(eye.position.z-feet.z<-2.5);
});

test('a merged doorway does not form a phantom wall and a back-facing panel still stops the lens',()=>{
  const wings=mergeGeometries([-1.6,1.6].map(x=>new BoxGeometry(2,4,.2).translate(x,1.5,1.6)));
  const {aim,eye,feet}=cameraAt([new Mesh(wings,new MeshBasicMaterial())]);
  assert.ok(aim());
  assert.ok(eye.position.z>2.75);
  feet.x=1.6;
  assert.ok(aim());
  assert.ok(eye.position.z>1.2 && eye.position.z<1.5);
  feet.z=3.2;
  assert.ok(aim({heading:Math.PI}));
  assert.ok(eye.position.z>1.7);
});

test('a tube crossing the sightline still retracts the camera at its actual surface',()=>{
  const path = new LineCurve3(new Vector3(-3,1.42,1.95),new Vector3(3,1.42,1.95));
  const rail = new Mesh(new TubeGeometry(path,4,.17,12),new MeshBasicMaterial());
  const {aim,eye} = cameraAt([rail]);
  assert.ok(aim({pitch:.16}));
  assert.ok(eye.position.z>1.5 && eye.position.z<1.85);
});

test('looking up beside a grade leaves the lens above the ground',()=>{
  const {aim,eye}=cameraAt([],(_x,z)=>z*.28);
  for(const pitch of [0,.15,.46,.8,1.05]){
    assert.ok(aim({pitch}));
    assert.ok(eye.position.y>eye.position.z*.28+.17);
  }
});

test('the real campus starting point and the centre of its arch remain usable at street height',()=>{
  const campus=groundById.get('soochow');
  const {infrastructure}=createTransit(()=>{});
  const {aim,feet,eye}=cameraAt([makeLandmarks(),infrastructure]);
  // The train bed curves around campus at head height. Its bounding box
  // surrounds every starting point, even though the nearest rail is far away.
  for (const aspect of [.48,2.05]) for(const pitch of [0,.16]){
    for(const x of [0,-.3,.3]){
      feet.set(campus.x+x,1.65,campus.z+gateZ+3.55);
      assert.ok(aim({aspect,pitch,reduced:true}));
      assert.ok(eye.position.z-feet.z>2.5);
    }
  }
  feet.x=campus.x;
  feet.z=campus.z+gateZ-.6;
  assert.ok(aim());
  assert.ok(eye.position.z-feet.z>2.5);
});

test('camera bounds survive a map-to-street detail swap and respect a cutaway',()=>{
  const wall=new Mesh(new BoxGeometry(5,4,.2),new MeshBasicMaterial());
  const shell=new Group();
  shell.add(wall);
  wall.rotation.y=.2;
  wall.position.set(0,1.5,2);
  const {eye,aim}=cameraAt([shell]);
  assert.ok(aim());
  const z=eye.position.z;
  wall.geometry=new BoxGeometry(5,4,.2);
  assert.ok(aim());
  assert.equal(eye.position.z,z);
  shell.visible=false;
  assert.ok(aim({dt:0}));
  assert.ok(eye.position.z>2.7);
});
