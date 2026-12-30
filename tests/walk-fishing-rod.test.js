import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Matrix4,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {createWalkAvatar} from '../src/walk-avatar.js';
import {loadCloseModel} from '../src/close-models.js';

function mockModels(t){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  t.mock.method(GLTFLoader.prototype,'loadAsync',async path=>{
    const bytes=await readFile(new URL('../public'+path,import.meta.url));
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  });
}

const feet=new Vector3(15,1.6,-11);
function fish(actor,heading,pitch,load=0,reel=0){
  actor.update(feet,heading,0,1/60,true,true,{pose:'fish',castMotion:{pitch,load,reel}});
  const target=new Vector3();
  assert.equal(actor.rodTip(target),target);
  const rod=actor.group.getObjectByName('walk-fishing-rod');
  assert.ok(rod.visible);
  const matrix=new Matrix4();
  rod.getMatrixAt(rod.count-1,matrix);
  const end=rod.localToWorld(new Vector3(0,.5,0).applyMatrix4(matrix));
  assert.ok(end.distanceTo(target)<1e-6,'line socket follows the outer end of the last red ring');
  assert.ok(target.clone().sub(feet).dot(actor.group.getWorldDirection(new Vector3()))>.3);
  return target;
}

test('the rod turns and bends while both hands stay on the grip and crank',async t=>{
  mockModels(t);
  const saved={self:globalThis.self,createImageBitmap:globalThis.createImageBitmap};
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  t.after(()=>{
    for(const [key,value] of Object.entries(saved)){
      if(value===undefined)delete globalThis[key];
      else globalThis[key]=value;
    }
  });
  for(const id of [null,'resident-07','resident-09','resident-19','resident-49']){
    const actor=createWalkAvatar(id?{id,mine:true}:null);
    fish(actor,.2,.26); // While waiting for the wardrobe.
    await actor.ready;
    const rod=actor.group.getObjectByName('walk-fishing-rod');
    const at=name=>actor.group.getObjectByName(name).getWorldPosition(new Vector3());
    const flat=fish(actor,.2,.26);
    assert.ok(fish(actor,.2,1.22).y>flat.y+.75);
    assert.ok(fish(actor,.2,.26,100).y<flat.y-.25);
    for(const pitch of [.26,.4,1.22]){
      for(const angle of [0,.81,Math.PI,4.72]){
        fish(actor,1.7,pitch,62,angle);
        assert.ok(at('handL').distanceTo(rod.getWorldPosition(new Vector3()))<.002);
        const matrix=new Matrix4();
        rod.getMatrixAt(10,matrix); // Cork handle at the end of the crank.
        const knob=rod.localToWorld(new Vector3().setFromMatrixPosition(matrix));
        assert.ok(at('handR').distanceTo(knob)<.002,id);
      }
    }
    actor.update(feet,0,0,1/60,true,true);
    assert.equal(rod.visible,false);
    actor.dispose();
  }
});

test('the procedural fallback can also cast and release the rod',async t=>{
  mockModels(t);
  const template=await loadCloseModel('cozy-wardrobe');
  const children=template.children;
  t.after(()=>{template.children=children;});
  template.children=[];
  const actor=createWalkAvatar(null);
  fish(actor,.5,.26);
  await actor.ready;
  assert.ok(fish(actor,.5,1.22).y>fish(actor,.5,.26).y+.75);
  actor.dispose();
  assert.equal(actor.group.children.length,0);
});
