import test from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry, BufferGeometry, Group, InstancedMesh, Matrix4, MeshBasicMaterial,
  Raycaster, Vector3} from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {occludedInstances} from '../src/block-occlusion.js';
import {topView} from '../src/map-undersides.js';

function batch(items, geometry = new BoxGeometry()) {
  const mesh = new InstancedMesh(geometry,new MeshBasicMaterial(),items.length);
  for (const [i,[x,y,z,w=1,h=w,d=w]] of items.entries()) {
    mesh.setMatrixAt(i,new Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  return mesh;
}

function scan(meshes, direction = new Vector3(0,0,1), nearest) {
  const iterator = occludedInstances(meshes,direction,nearest);
  let result;
  do { result = iterator.next(); } while (!result.done);
  return result.value;
}

test('all signed axes, a degenerate direction and the three degree guard around zero components', () => {
  for (const direction of [[1,0,0],[0,1,0],[0,0,1],[-1,0,0],[0,-1,0],[0,0,-1]]) {
    const d = new Vector3(...direction);
    const wall = batch([[...d.clone().multiplyScalar(6).toArray(),3]]);
    const target = batch([[0,0,0,.2]]);
    assert.equal(scan([wall,target],d).get(target)[0],1);
    assert.equal(scan([wall,target],d.negate()).get(target)[0],0);
    assert.equal(scan([wall,target],new Vector3()).get(target)[0],0);
  }
  // Although the centre ray hits the pole, rotating the camera within
  // the tolerated cone exposes the target at this depth.
  const pole = batch([[0,0,10,.5],[0,0,0,.2]]);
  assert.deepEqual([...scan([pole]).get(pole)],[0,0]);
  assert.deepEqual([...scan([pole],new Vector3(.015,0,1).normalize()).get(pole)],[0,0]);
});

test('partial silhouettes, touching edges, coplanar surfaces and clipped walls stay visible', () => {
  const scene = batch([
    [0,0,128,4,4,.5],
    [1.95,0,126,.4],         // peeks past the right edge
    [0,1.75,126,.5],         // touches the top edge
    [0,0,128,.5],            // coplanar front face
    [0,0,127.9996,.5],       // still within the depth guard on the GPU
    [0,0,126,.5],
    [0,0,129,.1]             // nearer than the blocker
  ]);
  assert.deepEqual([...scan([scene]).get(scene)],[0,0,0,0,0,1,0]);
  const wall = batch([[0,0,128,4,4,.5]]);
  const target = batch([[0,0,126,.5]]);
  assert.equal(scan([wall,target],undefined,128.2505).get(target)[0],0);
  assert.equal(scan([wall,target],undefined,128.30).get(target)[0],1);
  const diagonal = new Vector3(-1,1,1).normalize();
  const facade = batch([[-3,3,3,3,3,.6]]), window = batch([[0,0,0,.15]]);
  const front = new Vector3(-4.5,4.5,3.3).dot(diagonal);
  assert.equal(scan([facade,window],diagonal,front-.01).get(window)[0],0);
  assert.equal(scan([facade,window],diagonal,front+.01).get(window)[0],1);
});

test('only full box walls or the exact top-view kit variant can block another instance', () => {
  const small = batch([[0,0,0,.2]]);
  const wall = batch([[0,3,0,3,1,3]]);
  const up = new Vector3(0,1,0);
  const full = wall.geometry;
  wall.userData.districtBatch=.025;
  const open = topView(wall,full);
  const wrapper = new BufferGeometry();
  wrapper.setAttribute('position',open.attributes.position);
  wrapper.setIndex(open.index);
  wall.geometry = wrapper;
  assert.equal(scan([wall,small],up).get(small)[0],1);
  const above = batch([[0,6,0,.2]]);
  assert.equal(scan([wall,above],up.clone().negate()).get(above)[0],0);
  wall.geometry = full;
  assert.equal(scan([wall,above],up.clone().negate()).get(above)[0],1);
  for (const geometry of [
    new RoundedBoxGeometry(1,1,1,1,.13),
    full.clone().translate(.05,0,0),
    full.clone().setIndex(Array.from(full.index.array.slice(6))),
    full.clone().setIndex(Array(36).fill(0))
  ]) {
    wall.geometry = geometry;
    assert.equal(scan([wall,small],up).get(small)[0],0);
  }
  wall.geometry = full;
  full.setDrawRange(0,30);
  assert.equal(scan([wall,small],up).get(small)[0],0);
});

test('tilted or mirrored occluders, sliding doors, fabric and transparent pieces are excluded', () => {
  const target = batch([[0,0,0,.2]]);
  for (const alter of [
    mesh => { mesh.userData.sliding = [{index:0}]; },
    mesh => { mesh.userData.districtBatch = .55; },
    mesh => { mesh.material.alphaTest = .1; },
    mesh => { mesh.material.transparent = true; },
    mesh => { mesh.visible = false; },
    mesh => { mesh.material.depthWrite = false; },
    mesh => mesh.setMatrixAt(0,new Matrix4().makeRotationY(.6).setPosition(0,0,3)),
    mesh => mesh.setMatrixAt(0,new Matrix4().makeScale(-2,2,2).setPosition(0,0,3))
  ]) {
    const wall = batch([[0,0,3,3]]);
    alter(wall);
    assert.equal(scan([target,wall]).get(target)[0],0);
  }
});

test('uses world transforms without changing draw ranges, matrices, bounds or picking IDs', () => {
  const group = new Group();
  const wall = batch([[0,0,3,3]]), target = batch([[0,0,0,.2],[8,0,0,.2]]);
  group.add(wall);
  group.position.x = 8;
  group.updateMatrixWorld(true);
  const ray = new Raycaster(new Vector3(8,0,12),new Vector3(0,0,-1));
  const before = ray.intersectObject(target)[0].instanceId;
  const matrices = target.instanceMatrix.array.slice();
  const original = target.geometry;
  const bounds = original.boundingBox;
  const masks = scan([wall,target]);
  assert.deepEqual([...masks.get(target)],[0,1]);
  assert.equal(target.geometry,original);
  assert.equal(original.boundingBox,bounds);
  assert.equal(target.count,2);
  assert.deepEqual(target.instanceMatrix.array,matrices);
  assert.equal(ray.intersectObject(target)[0].instanceId,before);
  assert.equal(before,1);
});

test('budgeted scans yield while gathering and testing batches and are safe to cancel', () => {
  const row = batch(Array.from({length:512},(_,i) => [i,0,0,.6]));
  const work = occludedInstances([row],new Vector3(0,0,1));
  for (let i=0;i<6;i++) assert.ok(!work.next().done);
  work.return();
  assert.equal(row.geometry.boundingBox,null);
  assert.equal(row.count,512);
  assert.ok(scan([row]).get(row).every(n => n===0));
});

test('a wafer-thin frame remains in the draw even when its centre rays are all blocked',()=>{
  const wall=batch([[0,0,3,3]]);
  const frame=batch([[0,0,0,.022,.8,.8],[0,0,0,.7,.7,.7]]);
  assert.deepEqual([...scan([wall,frame]).get(frame)],[0,1]);
});
