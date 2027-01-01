import assert from 'node:assert/strict';
import test from 'node:test';
import {Frustum,Matrix4,OrthographicCamera,Raycaster,Vector3} from 'three';
import {createBreeze} from '../src/breeze.js';
import {makeBridges} from '../src/bridges.js';
import {groundById} from '../src/islands.js';
import {mapOffset,mapTarget,overviewHalfSize} from '../src/map-view.js';
import {mobileDistricts} from '../src/mobile-districts.js';
import {districtDetail,makeLandmarks} from '../src/models.js';
import {staticBatches} from '../src/static-batches.js';
import {createTransit} from '../src/transport.js';

function camera(aspect,half=overviewHalfSize(aspect)){
  const wide=aspect*half;
  const view=new OrthographicCamera(-wide,wide,half,-half,.01,660);
  view.position.copy(mapTarget).add(mapOffset);
  view.lookAt(mapTarget);
  view.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(view.projectionMatrix,view.matrixWorldInverse));
}
function draws(group,frustum){
  const calls=[];
  group.traverseVisible(m=>{
    if(m.isMesh&&m.material.visible!==false&&m.count!==0&&(!m.frustumCulled||m.intersectsFrustum(frustum)))calls.push(m);
  });
  return calls;
}

const frames=[camera(986/568),camera(330/549),camera(986/568,24),camera(330/549,40)];
const entire=camera(1,550);

test('the same opaque geometry, transforms, paints and shadow flags are sent in fewer batches',()=>{
  const breeze=createBreeze(),landmarks=makeLandmarks(()=>{},[],breeze.material,breeze.fabric);
  const bridges=makeBridges().group,transit=createTransit();
  const roots=[landmarks,bridges,transit.group,transit.infrastructure];
  for(const root of roots)root.updateMatrixWorld(true);
  const count=()=>frames.map(f=>roots.reduce((total,g)=>total+draws(g,f).length,0));
  const before=count(),original=draws(landmarks,entire);
  const originals=original.filter(m=>m.userData.districtBatch);
  const dynamic=original.filter(m=>m.userData.sliding||m.material===breeze.material||m.material===breeze.fabric);
  const ray=new Raycaster(),tower=groundById.get('mall-island');
  ray.set(new Vector3(tower.x+1,40,tower.z-5.5),new Vector3(0,-1,0));
  const ids=()=>ray.intersectObject(landmarks).map(h=>[h.object.id,h.instanceId]);
  const picks=ids();
  assert.ok(picks.length>0);
  const supports=draws(bridges,entire).filter(m=>m.geometry.type==='CylinderGeometry');
  const railings=bridges.children.filter(m=>!m.name&&m.geometry?.type==='BufferGeometry'&&m.receiveShadow);
  const station=transit.infrastructure.getObjectByName('station-expression');
  const show=staticBatches(landmarks,bridges,transit);
  for(const root of roots)root.updateMatrixWorld(true);
  const after=count();
  for(const i of [0,1])assert.ok(before[i]-after[i]>210);
  for(const i of [2,3])assert.ok(before[i]-after[i]>20);
  assert.deepEqual(ids(),picks);

  const visible=new Set(draws(landmarks,entire));
  assert.ok(dynamic.length&&dynamic.every(m=>visible.has(m)));
  const packed=landmarks.getObjectByName('district-drawing').children;
  const displaced=originals.filter(m=>!visible.has(m));
  const matrices=parts=>parts.reduce((n,m)=>n+m.count,0);
  assert.equal(matrices(displaced),matrices(packed));
  assert.ok(packed.length>50&&packed.length<displaced.length);
  for(const mesh of packed){
    const sources=displaced.filter(m=>m.material===mesh.material&&m.geometry===mesh.geometry&&
      m.matrixWorld.equals(mesh.matrixWorld)&&m.castShadow===mesh.castShadow&&m.receiveShadow===mesh.receiveShadow);
    assert.ok(sources.length>=2);
    for(const prop of ['instanceMatrix','instanceColor']){
      const expected=sources.flatMap(m=>Array.from(m[prop].array));
      assert.deepEqual(Array.from(mesh[prop].array),expected);
    }
  }
  const openArea=packed[0].userData.batchArea;
  show(true,openArea);
  const street=new Set(draws(landmarks,entire));
  assert.ok(packed.some(m=>street.has(m)));
  assert.ok(packed.every(m=>street.has(m)===(m.userData.batchArea!==openArea)));
  assert.ok(displaced.some(m=>street.has(m)));
  assert.equal(matrices(displaced.filter(m=>street.has(m))),matrices(packed.filter(m=>!street.has(m))));
  show(true);
  const rails=bridges.children.filter(m=>m.name==='bridge-railings');
  assert.ok(rails.length>20);
  for(const rail of rails){
    const edges=railings.filter(m=>m.material===rail.material);
    assert.ok(edges.length>=2&&rail.receiveShadow);
    for(const key of ['normal','position','uv']){
      const data=m=>Array.from(m.geometry.attributes[key].array);
      assert.deepEqual(data(rail),edges.flatMap(data));
    }
  }
  const columns=bridges.children.find(m=>m.isInstancedMesh&&m.geometry.type==='CylinderGeometry');
  assert.equal(columns.count,supports.length);
  assert.ok(columns.count>50);
  for(const [i,post] of supports.entries()){
    assert.equal(post.material,columns.material);
    assert.deepEqual(columns.instanceMatrix.array.slice(i*16,(i+1)*16),Float32Array.from(post.matrix.elements));
  }
  assert.ok(station.children.some(m=>m.isInstancedMesh&&m.count===4));
  assert.ok(station.userData.railFacility);

  // Repeated changes of device, lens and cutaway must never render both
  // representations. Picking continues to use the original building nodes.
  const detail=districtDetail(landmarks),phone=mobileDistricts(landmarks,new Map(),()=>{});
  for(const enabled of [false,true,false,true]){
    show(enabled);
    detail(enabled?1:5);
    for(const mobile of [true,false]){
      phone(mobile,2,false);
      const active=new Set(draws(landmarks,entire));
      assert.ok(packed.every(m=>active.has(m)===enabled));
      assert.ok(displaced.every(m=>active.has(m)!==enabled));
    }
  }

  // The second tier can combine district drawings, but must never capture
  // the original building nodes hidden by staticBatches' own visibility hook.
  const tris=list=>list.reduce((sum,m)=>sum+(m.count??1)*
    (m.geometry.index??m.geometry.attributes.position).count/3,0);
  const full=draws(landmarks,entire),desktop=draws(landmarks,frames[0]);
  phone(false,1,false,true,true);
  landmarks.updateMatrixWorld(true);
  const lowCalls=draws(landmarks,entire);
  assert.equal(tris(lowCalls),tris(full));
  assert.ok(draws(landmarks,frames[0]).length<desktop.length-200);
  assert.ok(displaced.every(m=>!lowCalls.includes(m)));
  assert.deepEqual(ids(),picks);
  phone(false,1,true,true,true);
  assert.deepEqual(draws(landmarks,entire).map(m=>m.id),full.map(m=>m.id));
});
