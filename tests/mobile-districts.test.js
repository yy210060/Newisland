import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {groundById} from '../src/islands.js';
import {makeLandmarks,districtDetail} from '../src/models.js';
import {mapOffset} from '../src/map-view.js';
import {makeTerrain} from '../src/terrain.js';
import {mobileGroundView} from '../src/mobile-ground.js';
import {mobileDistricts} from '../src/mobile-districts.js';

function topology(geom){
  const {position}=geom.attributes,index=geom.index.array;
  const arcs=new Map();
  let area=0;
  function mark(a,b){
    const key=Math.min(a,b)*position.count+Math.max(a,b);
    const n=(arcs.get(key)??0)+(a<b?1:-1);
    if(n===0)arcs.delete(key);
    else arcs.set(key,n);
  }
  for(let i=geom.groups[1].start;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2];
    mark(a,b);mark(b,c);mark(c,a);
    const bx=position.getX(b)-position.getX(a),bz=position.getZ(b)-position.getZ(a);
    const cx=position.getX(c)-position.getX(a),cz=position.getZ(c)-position.getZ(a);
    const signed=bz*cx-bx*cz;
    assert.ok(signed>=-1e-6);
    area+=signed*.5;
  }
  return {area,arcs};
}

test('handset terrain reuses every vertex, normal, UV and colour, preserving all boundaries and slopes',()=>{
  let full=0,handset=0,bytes=0;
  for(const island of groundById.values()){
    const original=makeTerrain(island).children[0].geometry;
    const view=mobileGroundView(original);
    full+=original.index.count;
    handset+=view.index.count;
    if(original===view)continue;
    bytes+=view.index.array.byteLength;
    for(const key of Object.keys(original.attributes))assert.equal(view.attributes[key],original.attributes[key]);
    const split=original.groups[1].start;
    assert.deepEqual(view.index.array.subarray(0,split),original.index.array.subarray(0,split));
    const a=topology(original),b=topology(view);
    assert.deepEqual(a.arcs,b.arcs,island.id);
    assert.ok(Math.abs(a.area-b.area)<1e-5,island.id);
    function slopes(g){
      const p=g.attributes.position.array,n=g.attributes.normal.array,idx=g.index.array,out=[];
      for(let i=split;i<idx.length;i+=3){
        const face=[idx[i],idx[i+1],idx[i+2]];
        if(face.some(v=>p[v*3+1]!==Math.fround(1.65)))out.push(...face);
      }
      return out;
    }
    assert.deepEqual(slopes(view),slopes(original),island.id);
  }
  assert.ok(handset<full*.80);
  assert.ok(bytes<1300000);
  console.log('Ground triangles',full/3,handset/3,'index bytes',bytes);
});

test('idle preparation can be interrupted, only handset overview changes, and precise culling never discards a visible instance',()=>{
  const grounds=new Map([...groundById].map(([id,g])=>[id,makeTerrain(g)]));
  const scene=makeLandmarks(()=>{});
  const supplied=new T.InstancedMesh(new T.SphereGeometry(1,18,9),new T.MeshBasicMaterial(),3);
  scene.add(supplied);scene.updateMatrixWorld(true);
  const originals=[...grounds.values()].map(g=>g.children[0].geometry);
  const queue=[];
  let paints=0;
  const trim=mobileDistricts(scene,grounds,()=>paints++,callback=>queue.push(callback));
  const detail=districtDetail(scene);
  const unchanged=()=>{for(const [i,g] of [...grounds.values()].entries())assert.equal(g.children[0].geometry,originals[i]);};
  trim(false,.75);unchanged();
  assert.equal(queue.length,0);
  trim(true,.75);queue.shift()({timeRemaining:()=>0});unchanged();
  trim(true,3);queue.shift()();unchanged();
  assert.equal(paints,0);
  trim(true,1);
  while(queue.length)queue.shift()();
  assert.equal(paints,1);
  assert.notEqual(grounds.get('soochow').children[0].geometry,originals[0]);
  trim(true,1,true);unchanged();
  trim(true,1);trim(false,.8);unchanged();
  const frustum=new T.Frustum(),cam=new T.OrthographicCamera(-50,50,100,-100,.1,700);
  const p=new T.Vector3(),m=new T.Matrix4(),box=new T.Box3();
  let native=0,culled=0;
  for(const [id,z] of [['soochow',1],['soochow',4.8],['housing-services-island',4.8],['okinawa',4.8],['labor',2.8]]){
    detail(z);trim(true,z);
    const g=groundById.get(id);
    for(let a=0;a<6;a++){
      p.set(g.x,1.5,g.z);
      cam.position.copy(mapOffset).applyAxisAngle(T.Object3D.DEFAULT_UP,a*1.04).add(p);
      cam.lookAt(p);cam.zoom=z;cam.updateProjectionMatrix();cam.updateMatrixWorld();
      frustum.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
      scene.traverseVisible(o=>{
        if(!o.userData.districtBatch||!frustum.intersectsObject(o))return;
        native++;
        if(o.intersectsFrustum(frustum))return;
        culled++;
        if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();
        for(let k=0;k<o.count;k++){
          o.getMatrixAt(k,m);
          box.copy(o.geometry.boundingBox).applyMatrix4(m.premultiply(o.matrixWorld));
          assert.equal(frustum.intersectsBox(box),false,id);
        }
      });
    }
  }
  console.log("Clipped batches",culled,"of",native);
  assert.ok(culled>native*.04);
  assert.ok(!Object.hasOwn(supplied,'intersectsFrustum'));
  trim(false,.75);unchanged();
  scene.traverse(obj=>assert.ok(!Object.hasOwn(obj,'intersectsFrustum')));
});
