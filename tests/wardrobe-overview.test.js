import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {Vector3,Group,BoxGeometry,InstancedMesh,MeshStandardMaterial,Matrix4,DoubleSide} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {topView} from '../src/map-undersides.js';

globalThis.__ATLAS_LOD_VERSIONS__={'cozy-wardrobe':'test'};
const {rememberPrimitives,unpackLevels}=await import('../src/model-levels.js');
delete globalThis.__ATLAS_LOD_VERSIONS__;
const {outfitView}=await import('../src/wardrobe-overview.js');
const {buildCozyPerson,poseCozyPerson,disposeCozyPerson}=await import('../src/cozy-people.js');
const {residentAppearance}=await import('../src/resident-appearance.js');
const {cozyLook}=await import('../src/cozy-looks.js');
const {residents,representatives}=await import('../src/citizens.js');
const {standingScale}=await import('../src/walking-animation.js');
const path=new URL('../public/art/',import.meta.url);
const buffer=b=>b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
const glb=await readFile(new URL('cozy-wardrobe.glb',path));
const {scene,parser}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(buffer(glb),'');
rememberPrimitives('cozy-wardrobe',scene,parser);
const bytes=await readFile(new URL('lod/cozy-wardrobe.bin',path));
const levels=unpackLevels(buffer(bytes),createHash('sha256').update(glb).digest('hex').slice(0,16),MeshoptDecoder);

test('the overview outfit follows the original rig and keeps every resident selectable',()=>{
  assert.ok(bytes.length<32000);
  let full=0,far=0;
  for(const person of [...residents,...representatives]){
    const appearance=residentAppearance(person);
    const rig=buildCozyPerson(scene,person,cozyLook(person,appearance.index),appearance);
    const initial=rig.model.children.filter(m=>m.isSkinnedMesh);
    const snapshot=initial.map(m=>[m.geometry,m.material,m.skeleton]);
    outfitView(rig,null,true);
    assert.equal(rig.overview,undefined);
    outfitView(rig,levels,true);
    const {draw}=rig.overview;
    assert.equal(draw.parent.userData.person,person);
    assert.equal(draw.skeleton,initial[0].skeleton);
    assert.equal(draw.skeleton.bones.length,19);
    assert.deepEqual(rig.model.children.filter(m=>m.isSkinnedMesh&&m.visible),[draw]);
    assert.ok(initial.every(m=>!m.visible));
    const {skinIndex,skinWeight,position,color}=draw.geometry.attributes;
    assert.ok(skinIndex.array.every(joint=>joint<19));
    assert.ok(position.array.every(Number.isFinite)&&color.array.every(Number.isFinite));
    for(let i=0;i<skinWeight.count;i++){
      const w=skinWeight.getX(i)+skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i);
      assert.ok(Math.abs(1-w)<.01);
    }
    full+=initial.reduce((sum,m)=>sum+m.geometry.index.count/3,0);
    far+=draw.geometry.index.count/3;
    outfitView(rig,levels,false);
    assert.equal(draw.visible,false);
    initial.forEach((mesh,i)=>{
      assert.ok(mesh.visible);
      assert.equal(mesh.geometry,snapshot[i][0]);
      assert.equal(mesh.material,snapshot[i][1]);
      assert.equal(mesh.skeleton,snapshot[i][2]);
    });
    let freed=false;
    draw.geometry.addEventListener('dispose',()=>freed=true);
    disposeCozyPerson(rig);
    assert.ok(freed);
  }
  assert.ok(far<full*.32);
});

test('a seated blink, shirt colour change and zoom restore the same height and hand position',()=>{
  const person=residents[1],appearance=residentAppearance(person);
  const rig=buildCozyPerson(scene,person,cozyLook(person,appearance.index),appearance);
  const gait={phase:0,angle:0,motion:0,sit:1,seatHeight:.42,
    gesture:{blink:1,lift:0,reach:0,yaw:0,pitch:0,lean:0},home:{action:'read',gesture:.5}};
  const pose=shirt=>poseCozyPerson(rig,new Vector3(),gait,standingScale,shirt,'seat');
  pose(appearance.shirt);
  const position=rig.grip.getWorldPosition(new Vector3()),scale=rig.model.scale.clone();
  outfitView(rig,levels,true);
  const {draw}=rig.overview;
  const before=draw.geometry.attributes.color.array.slice();
  pose('#e9461e');
  assert.notDeepEqual(draw.geometry.attributes.color.array,before);
  assert.ok(rig.eyelids.every(m=>!m.visible));
  outfitView(rig,levels,false);
  assert.ok(rig.eyelids.every(m=>m.visible===(m.material.userData.palette!=='fix_white')));
  assert.ok(rig.model.scale.equals(scale));
  assert.ok(position.equals(rig.grip.getWorldPosition(new Vector3())));
  assert.equal(rig.shirts[0].color.getHexString(),'e9461e');
  disposeCozyPerson(rig);
});

test('skip only downward triangles of rigid upright batches in the distant map',()=>{
  const box=new BoxGeometry(),group=new Group(),batch=new InstancedMesh(box,new MeshStandardMaterial(),2);
  group.add(batch);
  batch.userData.districtBatch=.025;
  batch.setMatrixAt(1,new Matrix4().makeRotationY(1));
  const view=topView(batch,box);
  assert.equal(view.index.count,30);
  assert.equal(view.attributes.uv,box.attributes.uv);
  assert.equal(box.index.count,36);
  assert.ok(view.index.array.every(i=>view.attributes.normal.getY(i)>-1));
  group.rotation.x=.4;
  group.updateMatrixWorld();
  assert.equal(topView(batch,box),box);
  group.rotation.x=0;
  group.updateMatrixWorld();
  batch.setMatrixAt(1,new Matrix4().makeRotationX(Math.PI));
  assert.equal(topView(batch,box),box);
  batch.setMatrixAt(1,new Matrix4());
  batch.material.side=DoubleSide;
  assert.equal(topView(batch,box),box);
});
