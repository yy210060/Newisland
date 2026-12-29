import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Box3,Group,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {outfits,residents} from '../src/citizens.js';
import {createWalkAvatar} from '../src/walk-avatar.js';
import {loadCloseModel} from '../src/close-models.js';

const dt=1/60;
const box=object=>new Box3().setFromObject(object,true);
function mockGLBs(t){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  return t.mock.method(GLTFLoader.prototype,'loadAsync',async path=>{
    const bytes=await readFile(new URL('../public'+path,import.meta.url));
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  });
}

test('a visitor uses a separate satchel rig only in third person and releases only local resources',async t=>{
  const load=mockGLBs(t);
  const scene=new Group(),feet=new Vector3(12,1.71,-4);
  let redraws=0;
  const person=createWalkAvatar(null,()=>redraws++);
  scene.add(person.group);
  person.update(feet,0,0,dt,false,true);
  assert.equal(load.mock.callCount(),0);
  assert.equal(person.group.visible,false);
  person.update(feet,0,0,dt,true,true);
  await person.ready;
  assert.equal(load.mock.callCount(),1);
  assert.equal(redraws,1);
  assert.equal(person.id,null);
  const group=person.group,model=group.children[0];
  const pack=group.getObjectByName('campus-satchel');
  assert.equal(pack.parent.name,'chest');
  assert.equal(model.userData.person,undefined);
  assert.ok(Math.abs(box(group).min.y-feet.y)<.008);
  assert.ok(Math.abs(box(group).max.y-feet.y-1.28)<.02);
  for(const angle of [0,.71,Math.PI/2,Math.PI,-Math.PI/2]){
    person.update(feet,angle,0,dt,true,true);
    const direction=group.getWorldDirection(new Vector3());
    assert.ok(direction.distanceTo(new Vector3(Math.sin(angle),0,-Math.cos(angle)))<1e-8);
    assert.ok(box(pack).getCenter(new Vector3()).sub(feet).dot(direction)<-.05);
  }
  const shared=model.children.find(node=>node.isSkinnedMesh);
  const old=shared.geometry;
  const dropShared=t.mock.method(old,'dispose'),dropPack=t.mock.method(pack.geometry,'dispose');
  person.update(feet,.77,0,dt,false,false);
  assert.equal(group.visible,false);
  person.update(feet,.77,0,dt,true,false);
  assert.equal(group.children[0],model);
  person.dispose();
  person.dispose();
  assert.equal(group.parent,null);
  assert.equal(dropPack.mock.callCount(),1);
  assert.equal(dropShared.mock.callCount(),0);
});

test('claimed outfit, stride and shoulder counter-swing survive turns and a stationary lift',async t=>{
  mockGLBs(t);
  const hero=createWalkAvatar({id:'resident-01',outfit:'plum',mine:true});
  const feet=new Vector3(-11,2.15,9);
  hero.update(feet,0,0,dt,true,true);
  await hero.ready;
  const group=hero.group,model=group.children[0];
  const shirt=model.children.find(m=>m.material?.name.startsWith('top_')&&m.material.userData.palette==='primary');
  assert.equal('#'+shirt.material.color.getHexString(),outfits.plum.color);
  assert.equal(hero.id,'resident-01');
  const depth=name=>group.worldToLocal(group.getObjectByName(name).getWorldPosition(new Vector3())).z;
  const lead=()=>depth('footR')-depth('footL');
  const size=model.scale.clone();
  for(let i=0;i<24;i++){
    feet.z-=.78/24;
    hero.update(feet,0,.78/24,dt,true,true);
    if(i===11||i===23){
      assert.ok(lead()*(depth('handR')-depth('handL'))<0);
      assert.ok(Math.abs(box(group).min.y-feet.y)<.013);
    }
    assert.ok(model.scale.equals(size));
  }
  hero.update(feet,0,0,.2,true,true);
  const stopped=lead();
  hero.update(feet.setY(3),1,0,.2,true,true);
  assert.ok(Math.abs(lead()-stopped)<1e-6);
  hero.dispose();
});

test('wheelchair tires follow actual travel, never a lift or fast travel',async t=>{
  mockGLBs(t);
  const person=residents.find(r=>r.usesWheelchair),hero=createWalkAvatar(person);
  const feet=new Vector3(1,1.7,-4);
  hero.update(feet,0,0,dt,true,false);
  await hero.ready;
  const wheel=hero.group.getObjectByName('spin_rear_left');
  assert.ok(wheel);
  assert.ok(Math.abs(box(hero.group).min.y-feet.y)<.008);
  hero.update(feet.setZ(-4.1),0,.1,dt,true,false);
  const rolled=wheel.rotation.x;
  assert.ok(Math.abs(rolled-.1/wheel.position.y)<1e-6);
  hero.update(feet.setY(4),0,0,dt,true,false);
  hero.update(feet.setX(76),.73,75,dt,true,false);
  assert.equal(wheel.rotation.x,rolled);
  hero.dispose();
});

test('a delayed outfit never mounts after the player leaves',async t=>{
  mockGLBs(t);
  const redraw=t.mock.fn(),hero=createWalkAvatar(null,redraw);
  hero.update(new Vector3(),0,0,dt,true,false);
  hero.dispose();
  await hero.ready;
  assert.equal(hero.group.children.length,0);
  assert.equal(redraw.mock.callCount(),0);
});

test('other claims stay private and each uploaded rig retains its own body and ground contact',async t=>{
  mockGLBs(t);
  const other=createWalkAvatar({mine:false,id:'resident-01',outfit:'plum'});
  assert.equal(other.id,null);
  other.dispose();
  // GLTFLoader on Node needs a stand-in for the browser image decoder.
  const saved={self:globalThis.self,createImageBitmap:globalThis.createImageBitmap};
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  t.after(()=>{
    for(const [key,value] of Object.entries(saved)){
      if(value===undefined)delete globalThis[key];
      else globalThis[key]=value;
    }
  });
  const feet=new Vector3(-13,2.5,-26);
  for(const id of ['resident-09','resident-19','resident-49']){
    const actor=createWalkAvatar({id,outfit:'plum',mine:true});
    actor.update(feet,.75,0,dt,true,true);
    await actor.ready;
    const model=actor.group.getObjectByName('guest-'+id);
    assert.ok(model,id);
    assert.equal(model.userData.person,undefined);
    const bounds=box(actor.group);
    assert.ok(Math.abs(bounds.min.y-feet.y)<.01,id);
    assert.ok(Math.abs(bounds.max.y-feet.y-1.28)<.03,id);
    actor.update(feet,.75,.12,dt,true,true);
    assert.ok(Math.abs(box(actor.group).min.y-feet.y)<.05,id);
    actor.dispose();
    assert.equal(actor.group.children.length,0);
  }
});

test('an unusable wardrobe still leaves a visible, disposable visitor',async t=>{
  mockGLBs(t);
  const template=await loadCloseModel('cozy-wardrobe');
  const children=template.children;
  t.after(()=>{template.children=children;});
  template.children=[];
  const hero=createWalkAvatar(null),feet=new Vector3(15,1.6,17);
  hero.update(feet,.51,0,dt,true,false);
  await hero.ready;
  const bounds=box(hero.group);
  assert.ok(Math.abs(bounds.min.y-feet.y)<.01);
  assert.ok(Math.abs(bounds.max.y-feet.y-1.28)<.06);
  hero.update(feet,.51,.025,dt,true,false);
  hero.dispose();
  assert.equal(hero.group.children.length,0);
});
