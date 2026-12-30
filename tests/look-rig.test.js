import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {residents} from '../src/citizens.js';
import {defaultLook,lookTint} from '../src/look-design.js';
import {makeCozyPeople} from '../src/cozy-people.js';
import {residentAppearance} from '../src/resident-appearance.js';
import {residentPortrait} from '../src/resident-portraits.js';
import {createWalkAvatar} from '../src/walk-avatar.js';
import {residentScale} from '../src/walkers.js';

function localModels(t){
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  t.mock.method(GLTFLoader.prototype,'loadAsync',async path=>{
    const bytes=await readFile(new URL('../public'+path,import.meta.url));
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  });
  const saved={self:globalThis.self,createImageBitmap:globalThis.createImageBitmap,document:globalThis.document};
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1,close(){}});
  globalThis.document={};
  t.after(()=>{
    for(const [key,value] of Object.entries(saved)){
      if(value===undefined)delete globalThis[key];
      else globalThis[key]=value;
    }
  });
}

test('map outfits can hot-swap on an existing walker without resizing or replacing the resident',async t=>{
  localModels(t);
  for(const resident of [residents[0],residents[6]]){
    const design={...defaultLook(resident),height:'tall',hat:'beret',bag:'camera',shirt:'navy'};
    const person={...resident,design};
    const group=new Group(),items=[residentAppearance(person)];
    const art=makeCozyPeople(group,[person],items);
    await art.ready;
    const position=new Vector3(1,.39,1),positions=new Map([[person.id,position]]);
    assert.equal(art.show(positions,null,null),true);
    function dress(mode){
      art.dress(0,mode);
      const gait={angle:0,phase:.63,motion:.8,gesture:{},chairDistance:.1};
      assert.ok(art.pose(0,position,gait,residentScale(person),items[0].shirt,person.usesWheelchair?'chair':'walk'));
      const model=group.getObjectByName('cozy-'+person.id);
      assert.ok(model.visible&&model.userData.person===person);
      assert.equal(art.hasWheelchair(0),!!person.usesWheelchair);
      assert.ok(Number.isFinite(art.grip(0,new Vector3()).length()));
      return model;
    }
    const original=dress('daily');
    person.design={...design};
    assert.equal(dress('daily'),original);
    let disposed=0;
    for(const id of ['studio-bag','studio-headwear']){
      original.getObjectByName(id).geometry.addEventListener('dispose',()=>disposed++);
    }
    person.wardrobe={rain:{...design,hat:'cap',shirt:'berry',height:'short'}};
    const rain=dress('rain');
    assert.notEqual(rain,original);
    assert.equal(disposed,2);
    assert.equal(items[0].shirt,lookTint('shirt','berry'));
    assert.equal(rain.scale.x,original.scale.x);
    assert.equal(dress('rain'),rain);
    for(const mode of ['cold','sport','swim','night','daily'])assert.equal(dress(mode).scale.x,original.scale.x);
    assert.equal(items[0].shirt,lookTint('shirt','navy'));
    person.design=null;
    assert.equal(dress('daily').getObjectByName('studio-headwear'),undefined);
    assert.deepEqual(items[0],residentAppearance(resident));
  }
});

test('room gestures and the quilt track the visitor through turns and disappear when leaving',async t=>{
  localModels(t);
  for(const resident of [residents[0],residents[6],residents[8],null]){
    if(resident){
      const saved=resident.design;
      const base=defaultLook(resident);
      if(base)resident.design={...base,height:'short',bag:'camera'};
      t.after(()=>{if(saved===undefined)delete resident.design;else resident.design=saved;});
    }
    const actor=createWalkAvatar(resident?{id:resident.id,mine:true}:null);
    await actor.ready;
    const feet=new Vector3(5,.41,-7);
    const obj=name=>actor.group.getObjectByName(name);
    for(const pose of ['read','meal','computer','plant','sleep']){
      const sit=['read','meal','computer'].includes(pose)?1:0;
      for(const heading of [0,Math.PI*.5,Math.PI]){
        actor.update(feet,heading,0,.05,true,true,{pose,sit,seatHeight:.29,anchored:true});
        actor.group.updateMatrixWorld(true);
        const prop=obj('home-held-item');
        assert.equal(prop.visible,pose!=='computer');
        assert.ok(prop.count<=prop.instanceMatrix.count);
        assert.equal(obj('visitor-stool'),undefined);
        for(const bone of ['handL','handR','head','footL','footR'])assert.ok(obj(bone).matrixWorld.elements.every(Number.isFinite));
        if(pose==='sleep'){
          const head=actor.group.worldToLocal(obj('head').getWorldPosition(new Vector3()));
          assert.ok(head.y>.15&&head.z>.3&&head.z<.95);
          assert.equal(prop.count,18);
          assert.ok(!obj('campus-satchel')?.visible);
        }
      }
    }
    actor.update(feet,0,.02,.03,true,false);
    assert.equal(obj('home-held-item').visible,false);
    if(resident?.design)assert.ok(obj('studio-bag').visible);
    if(!resident)assert.ok(obj('campus-satchel').visible);
    actor.dispose();
    assert.equal(actor.group.children.length,0);
  }
});

test('directory portraits use only validated style colours and preserve legacy thumbnails',()=>{
  const person=residents[0];
  const design={...defaultLook(person),shirt:'berry'};
  const custom=residentPortrait({...person,design},null,true);
  assert.match(custom,/<svg/);
  assert.ok(custom.includes(lookTint('shirt','berry')));
  const invalid={...design,shirt:'<script>'};
  assert.equal(residentPortrait({...person,design:invalid}),residentPortrait(person));
  assert.doesNotMatch(residentPortrait(person),/<svg/);
  assert.equal(residentPortrait({...residents[8],design}),residentPortrait(residents[8]));
});

test('matching accessories share indexed geometry and release on the last wardrobe change',async t=>{
  localModels(t);
  const design={...defaultLook(residents[0]),hat:'bucket',bag:'pack'};
  const people=residents.slice(0,2).map(p=>({...p,design}));
  const group=new Group(),art=makeCozyPeople(group,people,people.map(p=>residentAppearance(p)));
  await art.ready;
  art.show(new Map(people.map(p=>[p.id,new Vector3()])),null,null);
  const shapes=people.map(p=>group.getObjectByName('cozy-'+p.id).getObjectByName('studio-bag').geometry);
  assert.equal(shapes[0],shapes[1]);
  assert.ok(shapes[0].index);
  let releases=0;
  shapes[0].addEventListener('dispose',()=>releases++);
  art.dress(0,'night');
  assert.equal(releases,0);
  art.dress(1,'night');
  assert.equal(releases,1);
});

test('an outdoor visitor uses their saved rain outfit and returns to daily clothes indoors',async t=>{
  localModels(t);
  const person=residents[6],old={design:person.design,wardrobe:person.wardrobe};
  t.after(()=>{
    for(const [key,value] of Object.entries(old)){
      if(value===undefined)delete person[key];
      else person[key]=value;
    }
  });
  person.design={...defaultLook(person),hat:'none',earrings:'none',glasses:'none',bag:'none',top:'tshirt'};
  person.wardrobe={rain:{...person.design,hat:'beret',bag:'pack'}};
  let mode='daily';
  const avatar=createWalkAvatar({id:person.id,mine:true},null,()=>mode);
  await avatar.ready;
  function enter(next){
    mode=next;
    avatar.update(new Vector3(),.07,.01,.016,true,false);
    const chair=avatar.group.getObjectByName('resident-wheelchair');
    assert.ok(chair.visible);
    return chair.parent;
  }
  const base=enter('daily');
  assert.ok(!base.getObjectByName('studio-headwear'));
  const rain=enter('rain');
  assert.equal(enter('rain'),rain);
  assert.ok(rain.getObjectByName('studio-headwear'));
  assert.ok(rain.getObjectByName('studio-bag'));
  assert.equal(rain.scale.x,base.scale.x);
  assert.ok(enter('cold').getObjectByName('studio-headwear'));
  assert.ok(!enter('daily').getObjectByName('studio-headwear'));
  avatar.dispose();
});
