import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {Group,Matrix4,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {residents,animals} from '../src/citizens.js';
import {makeCozyPeople} from '../src/cozy-people.js';
import {residentAppearance} from '../src/resident-appearance.js';
import {residentPhase} from '../src/life-data.js';
import {reusePose} from '../src/pose-budget.js';
import {standingScale} from '../src/walking-animation.js';
import {createWalkers} from '../src/walkers.js';

test('distant pose samples are staggered, with immediate turns, long steps and clock resets',()=>{
  const gait={motion:1,phase:1,angle:0};
  const samples=Array.from({length:24},()=>({}));
  const updates=seconds=>samples.filter((s,i)=>!reusePose(s,seconds,i,gait)).length;
  assert.equal(updates(0),24);
  const count=updates(1/30);
  assert.ok(count>=8 && count<=13);
  gait.phase+=1.2;
  assert.equal(updates(.034),24);
  gait.angle+=.18;
  assert.equal(updates(.035),24);
  assert.equal(updates(.035),0);
  assert.equal(updates(.033),24);
});

test('same GLB keeps its root, outfit and scale through reuse, visibility and zoom changes',async t=>{
  const bytes=await readFile(new URL('../public/art/cozy-wardrobe.glb',import.meta.url));
  const glb=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(
    bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  t.mock.method(GLTFLoader.prototype,'loadAsync',async()=>glb);
  const document=globalThis.document;
  globalThis.document={};
  t.after(()=>{
    if(document===undefined)delete globalThis.document;
    else globalThis.document=document;
  });
  const p=residents[0],appearance=residentAppearance(p),point=new Vector3(14,1.7,30);
  const group=new Group(),rigs=makeCozyPeople(group,[p],[appearance]);
  await rigs.ready;
  const positions=new Map([[p.id,point]]);
  rigs.show(positions);
  const model=group.children[0],gait={phase:0,angle:.37,motion:0,sit:1};
  assert.equal(model.userData.person,p);
  const calls=t.mock.method(model,'updateMatrixWorld');
  function pose(t,shirt=appearance.shirt,mode='walk'){
    rigs.pose(0,point,gait,standingScale,shirt,mode,undefined,undefined,false,t);
    return calls.mock.callCount();
  }
  assert.equal(pose(0),1);
  const size=model.scale.clone(),elevation=model.position.y-point.y;
  point.add(new Vector3(.03,.008,.02));
  gait.angle+=.03;
  assert.equal(pose(.01),1);
  assert.ok(model.position.distanceTo(point.clone().add(new Vector3(0,elevation,0)))<1e-9);
  assert.equal(model.rotation.y,gait.angle);
  assert.equal(pose(.012,'#806050'),2);
  assert.equal(pose(.014,'#806050','seat'),3);
  assert.equal(pose(.015,'#806050','seat'),3);
  rigs.setVisible(0,false);
  rigs.setVisible(0,true);
  assert.equal(pose(.016,'#806050','seat'),4);
  assert.equal(pose(undefined),5);
  assert.equal(pose(undefined),6);
  assert.equal(pose(.018),7);
  assert.deepEqual(model.scale,size);
  assert.equal(group.children.length,1);
});

test('mobile overview preserves every path, head target, passenger state and tracked pet stride',()=>{
  const epoch=Date.UTC(2026,11,28),target=new Vector3(0,1.7,0);
  const transit={followPoint:()=>target,rider:(_,i,out)=>out.copy(target)};
  const ordinary=createWalkers(transit),mobile=createWalkers(transit);
  const states=residents.map((p,i)=>residentPhase(p,i,epoch,epoch+280000,epoch));
  const pet=animals[0];
  const limbs=walkers=>walkers.group.children.find(o=>o.userData.walker==='animal-limbs');
  const counts=[];
  for(const [i,walkers] of [ordinary,mobile].entries()){
    walkers.setLife({epoch,travelEpoch:epoch,states});
    counts.push(0);
    const legs=limbs(walkers),set=legs.setMatrixAt;
    legs.setMatrixAt=function(...args){counts[i]++;return set.apply(this,args);};
  }
  const matrix=new Matrix4(),expected=new Matrix4();
  for(let n=0;n<90;n++){
    const t=280+n/30;
    const close=n>=60,reduced=n>=50 && n<60;
    for(const w of [ordinary,mobile]){
      w.showDetails(target,close,pet.id,null,w===mobile);
      w.update(t,epoch+t*1000,reduced);
    }
    for(const [i,{person,point,hidden}] of ordinary.targets.entries()){
      const match=mobile.targets[i];
      assert.equal(match.person,person);
      assert.equal(match.hidden,hidden);
      assert.ok(point.equals(match.point),person.id);
      assert.ok(ordinary.lookup(person.id).equals(mobile.lookup(person.id)),person.id);
      assert.equal(ordinary.mode(person.id),mobile.mode(person.id));
    }
    assert.deepEqual(ordinary.passengers,mobile.passengers);
    assert.deepEqual(ordinary.westRides,mobile.westRides);
    assert.equal(mobile.pick(0,'animal-limbs'),pet);
    for(let i=0;i<(close||reduced?limbs(mobile).count:4);i++){
      limbs(ordinary).getMatrixAt(i,expected);
      limbs(mobile).getMatrixAt(i,matrix);
      assert.ok(matrix.equals(expected));
    }
  }
  assert.ok(counts[1]<counts[0]*.9);
});
