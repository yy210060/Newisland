import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Box3, Group, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { animals } from '../src/citizens.js';
import { childrenBench, buildCityBeautification } from '../src/city-beautification.js';
import { islandById } from '../src/islands.js';
import { createPetMovement } from '../src/pet-motion.js';
import { petPosture } from '../src/pet-activities.js';
import { makeCozyPets } from '../src/cozy-pets.js';
import { walkLoop } from '../src/routes.js';
import {petScale, petStride, quadrupedStep} from '../src/walking-animation.js';

test('the children’s island cat visits a real bench, clears its edge and returns to the same walk', () => {
  const seat=childrenBench(), island=islandById.get('children'), boards=[];
  buildCityBeautification({lamp(){},part(shape,x,y,z,w,h,d){
    if (shape==='box' && Math.abs(y+h/2-seat.y)<1e-6 && Math.abs(x+island.x-seat.x)<w/2)
      boards.push([z+island.z-d/2,z+island.z+d/2]);
  }},island);
  assert.equal(boards.length,6);
  assert.ok(boards[0][0]<seat.z-.36 && boards.at(-1)[1]>seat.z+.36);
  const index=animals.findIndex(a=>a.island==='children' && a.kind==='cat');
  for(const fps of [20,60]) {
    const move=createPetMovement(animals[index],index);
    const p=new Vector3(), previous=new Vector3();
    let start,end,peak=0,onSeat=0,arcs=0,active=false;
    for(let i=0;i<=18*fps;i++){
      move(i/fps,null,false,p);
      if(i)assert.ok(previous.distanceTo(p)<2.97/fps);
      if(move.activity?.name==='bench') {
        start??=p.clone();
        end=p.clone();
        const arc=move.activity.tuck>0;
        if(arc&&!active)arcs++;
        active=arc;
        peak=Math.max(peak,p.y);
        if(Math.abs(p.z-seat.z)<seat.depth/2+.24)assert.ok(p.y>=seat.y-1e-5);
        if(Math.abs(p.y-seat.y)<1e-5&&Math.abs(p.z-seat.z)<.01)onSeat++;
      }
      previous.copy(p);
    }
    assert.equal(arcs,2);
    assert.ok(peak>seat.y+.17 && peak<seat.y+.28);
    assert.ok(onSeat>fps*4);
    assert.ok(start.distanceTo(end)<.05);
    assert.ok(end.distanceTo(p)>1);
  }
  for(const owner of [null,walkLoop('children')[6]]) {
    const move=createPetMovement(animals[index],index), p=new Vector3();
    for(let i=0;i<600;i++){
      move(i/30,owner,false,p,!owner);
      assert.notEqual(move.activity?.name,'bench');
    }
  }
});

test('outdoor routines vary by species and stop before each next walk', () => {
  for(const [i,pet] of animals.slice(0,2).entries()) {
    const move=createPetMovement(pet,i), point=new Vector3(),prev=new Vector3();
    const actions=new Set();
    for(let frame=1;frame<3000;frame++) {
      prev.copy(point);
      move(frame/30,null,false,point);
      if(!move.activity)continue;
      const action=move.activity;
      actions.add(action.name);
      const pose=petPosture({},action,pet.kind==='cat');
      assert.ok(Object.values(pose).every(Number.isFinite));
      if(action.elapsed>0)assert.ok(point.equals(prev));
    }
    assert.deepEqual(actions,new Set(i?['sniff','play','nap','look']:['stretch','groom','look']));
  }
});

test('the authored paws stay level and move continuously during a complete stride and rest activities', async t => {
  const saved={self:globalThis.self,createImageBitmap:globalThis.createImageBitmap,document:globalThis.document};
  globalThis.self=globalThis;
  globalThis.document={};
  globalThis.createImageBitmap=async()=>({width:0,height:0,close(){}});
  t.after(()=>{for(const [key,value] of Object.entries(saved)){
    if(value===undefined)delete globalThis[key];
    else globalThis[key]=value;
  }});
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  t.mock.method(GLTFLoader.prototype,'loadAsync',async path=>{
    const bytes=await readFile(new URL('../public'+path,import.meta.url));
    return loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  });
  const items=animals.slice(0,2), group=new Group(), origin=new Vector3();
  const positions=new Map(items.map(p=>[p.id,origin]));
  let resolve,loaded=0;
  const ready=new Promise(r=>{resolve=r});
  const art=makeCozyPets(group,items,()=>{if(++loaded===2)resolve()});
  art.show(origin,true,positions);
  await ready;
  art.show(origin,true,positions);
  for(const pet of items){
    const cat=pet.kind==='cat', rig=group.getObjectByName('detailed-'+pet.id);
    const paws=(cat?['FrontLowerLeg_L','FrontLowerLeg_R','BackLowerLeg_L','BackLowerLeg_R']:
      ['paw_FL','paw_FR','paw_BL','paw_BR']).map(name=>rig.getObjectByName(name));
    const lengths=paws.map(b=>b.position.length());
    const pose=(name,elapsed,motion=0,extra={},size=1)=>{
      const gesture=petPosture({pitch:0,yaw:0,ear:0,tail:0},{name,elapsed,duration:3,...extra},cat);
      const gait={phase:2*Math.PI*elapsed,angle:.52,motion,gesture};
      assert.ok(art.pose(pet,origin,gait,size,elapsed));
      return paws.map((bone,i)=>{
        assert.equal(bone.position.length(),lengths[i]);
        return bone.getWorldPosition(new Vector3());
      });
    };
    let prev;
    for(let frame=0;frame<=120;frame++) {
      const points=pose('walk',frame/120,1);
      if(prev)for(const [i,p] of points.entries())assert.ok(prev[i].distanceTo(p)<.007);
      prev=points;
    }
    // Sample the real skinned paws while the root advances along a street.
    // Every paw must stay in the same world position until its next lift.
    const size=petScale[pet.kind], stance=paws.map(()=>null), planted=new Set();
    for(let i=0;i<240;i++) {
      const u=i/120;
      origin.set(Math.sin(.52),0,Math.cos(.52)).multiplyScalar(u*petStride[pet.kind]*size);
      const points=pose('walk',u,1,{},size);
      for (const [j,p] of points.entries()) {
        if(quadrupedStep(u*2*Math.PI,j,pet.kind).lift>.00001)stance[j]=null;
        else if(stance[j]){
          assert.ok(p.distanceTo(stance[j])<.001,pet.kind+' sliding paw '+j+' at '+i);
          planted.add(j);
        } else stance[j]=p;
      }
    }
    assert.equal(planted.size,4);
    origin.set(0,0,0);
    const anchors=pose('look',0);
    if(cat) {
      const feet=pose('stretch',4,0,{duration:6.9,bask:true,sunYaw:.3,cue:'knead'});
      assert.ok(rig.getObjectByName('Lids').position.z>.019);
      for(const [i,p] of feet.entries())assert.ok(Math.abs(p.y-anchors[i].y)<.008);
    } else {
      pose('nap',4.7,0,{duration:5.8});
      assert.ok(rig.getObjectByName('shut_L').position.z<.205);
    }
    for(const paw of [-1,1]){
      const points=pose(cat?'groom':'sniff',1.65,0,{paw,cue:cat?null:'track'});
      const active=paw===1?0:1, other=1-active;
      assert.ok(points[active].y>anchors[active].y+(cat?.065:.01));
      assert.ok(Math.abs(points[other].y-anchors[other].y)<.008);
    }
    for(const cue of ['shake','listen']) {
      for(const t of [.45,.78,1.12]) {
        const feet=pose('look',t,0,{cue,paw:-1});
        for(const [i,p] of feet.entries())assert.ok(p.distanceTo(anchors[i])<.012);
      }
    }
    const scale=rig.scale.clone();
    for(const name of cat?['groom','stretch']:['sniff','play','nap']) {
      const points=pose(name,1.24);
      const bounds=new Box3().setFromObject(rig,true);
      assert.ok(Math.abs(bounds.min.y)<.004);
      assert.ok(rig.scale.equals(scale));
      for(const [i,p] of points.entries()){
        if(name==='groom' && !i)assert.ok(p.y>anchors[i].y+.067);
        else assert.ok(Math.abs(p.y-anchors[i].y)<.008);
      }
      if(name==='nap')assert.ok(rig.getObjectByName('shut_L').position.z>.205);
      if(name==='stretch')assert.ok(points[0].distanceTo(points[2])>anchors[0].distanceTo(anchors[2])+.066);
    }
  }
});

test('individual routines include a paw preference, listening, shaking and a slow release before following',()=>{
  const moods=new Set(),tempos=new Set(),point=new Vector3();
  for(const [i,pet] of animals.entries()){
    const move=createPetMovement(pet,i);
    const gestures=new Set();
    for(let f=0;f<180*24;f++){
      move(f/24,null,false,point);
      const action=move.activity;
      if(!action)continue;
      const p=petPosture({},action,pet.kind==='cat');
      tempos.add(action.tempo);
      moods.add(p.pawSide);
      if(p.tracking>.8)gestures.add('track');
      if(p.wipe>.8)gestures.add('wash');
      if(Math.abs(p.knead)>.8)gestures.add('knead');
      if(Math.abs(p.roll)>.29)gestures.add('listen');
      if(Math.abs(p.rock)>.036 && Math.abs(p.flap)>.07)gestures.add('shake');
    }
    assert.deepEqual(gestures,new Set(pet.kind==='cat'?['wash','knead','listen','shake']:['track','listen','shake']));
  }
  assert.equal(tempos.size,6);
  assert.equal(moods.size,2);
  const pet=animals[0],move=createPetMovement(pet,0);
  let time=0;
  while(time<60 && !(move.activity?.name==='groom' && move.activity.elapsed>1)){
    time+=.025;
    move(time,null,false,point);
  }
  assert.ok(time<60);
  const owner=walkLoop(pet.island)[5],at=point.clone();
  let groom=1;
  for(let i=1;i<=16;i++){
    move(time+i*.025,owner,false,point);
    const p=petPosture({},move.activity,true);
    assert.ok(p.groom<=groom && groom-p.groom<.1);
    if(p.groom>0)assert.ok(at.equals(point));
    groom=p.groom;
  }
  assert.equal(groom,0);
});
