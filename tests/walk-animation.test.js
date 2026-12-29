import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {freeWalker} from '../src/free-walk.js';
import {createWalkAvatar} from '../src/walk-avatar.js';
import {terraces,treadHeight} from '../src/terraces.js';
import {groundById} from '../src/islands.js';

const dt=1/60;
function setup(){
  const ground={sample:()=>({area:'road',y:1}),liftAt:()=>null};
  const frame={};
  const visitor=freeWalker(ground,{
    reset(){},aim(_view,_focus,_aspect,feet){frame.eye=feet.y;return true;}
  });
  visitor.setAvatar({update(_p,body,_d,_t,_visible,_still,motion){
    Object.assign(frame,{body,speed:motion.speed,sit:motion.sit});
  }});
  visitor.arrive({x:0,y:1,z:0,area:'road',heading:0});
  function step(seconds=dt,reduced=false){visitor.step(seconds,reduced);visitor.aim();return frame.speed;}
  return {visitor,frame,step};
}

test('walking accelerates from a responsive nudge, sprints, brakes and stops on dialog release',()=>{
  const {visitor,step}=setup();
  visitor.held.add('forward');
  const first=step(.095);
  assert.ok(-visitor.feet.z>.08 && first<1.42);
  assert.ok(step()>first);
  visitor.held.add('fast');
  const accelerating=step();
  assert.ok(accelerating>1.42&&accelerating<2.46);
  for(let i=0;i<8;i++)step();
  assert.ok(Math.abs(step()-2.46)<1e-6);
  visitor.held.clear();
  const slowing=step();
  assert.ok(slowing<2.46&&slowing>step());
  visitor.stop();
  const at=visitor.feet.clone();
  for(let i=0;i<10;i++)assert.equal(step(),0);
  assert.deepEqual(visitor.feet,at);
  visitor.setStick(0,.5);
  assert.ok(Math.abs(step(dt,true)-.71)<1e-6);
  visitor.setStick(0,0);
  assert.equal(step(dt,true),0);
});

test('body follows the shortest arc independently of free look and seated posture',()=>{
  const {visitor,step,frame}=setup();
  visitor.held.add('forward');
  visitor.turn(3.08,0);
  step();
  assert.ok(frame.body>0&&frame.body<.2);
  for(let i=0;i<25;i++)step();
  visitor.turn(.16,0);
  step();
  assert.ok(frame.body< -3);
  visitor.setPose('sit');
  const at=visitor.feet.clone();
  step();
  assert.ok(frame.sit>0&&frame.sit<1);
  for(let i=0;i<18;i++)step();
  const facing=frame.body;
  visitor.turn(-1,.3);
  step();
  assert.equal(frame.body,facing);
  assert.deepEqual(visitor.feet,at);
  assert.ok(frame.eye<visitor.feet.y);
  assert.equal(frame.sit,1);
  visitor.held.add('right');
  step(dt,true);
  assert.equal(visitor.pose,null);
  assert.equal(frame.sit,0);
  visitor.setPose('fish');
  visitor.reset();
  assert.equal(visitor.pose,null);
});

test('the skinned visitor adapts both shoes, sits and grasps a disposable fishing rod at a stable scale',async t=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  t.mock.method(GLTFLoader.prototype,'loadAsync',async path=>{
    const b=await readFile(new URL('../public'+path,import.meta.url));
    return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'');
  });
  const avatar=createWalkAvatar(null),feet=new Vector3();
  await avatar.ready;
  avatar.update(feet,0,0,dt,true,true);
  const group=avatar.group,model=group.children[0],scale=model.scale.clone();
  const point=name=>group.getObjectByName(name).getWorldPosition(new Vector3());
  const hip=point('hips').y;
  let queries=0;
  const grade={speed:1.42,sample(_x,z){queries++;return -.23*z;}};
  for(let i=0;i<16;i++){
    feet.z-=.78/16;feet.y=-.23*feet.z;
    avatar.update(feet,0,.78/16,.78/16/1.42,true,false,grade);
    const left=point('footL'),right=point('footR');
    for(const foot of [left,right])assert.ok(foot.y+.23*foot.z>.056);
    assert.ok(Math.min(left.y+.23*left.z,right.y+.23*right.z)<.114);
  }
  assert.equal(queries,32);
  avatar.update(feet,0,0,dt,true,true,grade);
  avatar.update(feet,0,.03,dt,false,true,grade);
  assert.equal(queries,32);
  const stairs=terraces.campus,land=groundById.get(stairs.island);
  const run=(stairs.bottom-.32-stairs.top)/stairs.steps;
  for(let i=0;i<3;i++){
    const z=stairs.top+(i+.5)*run;
    feet.set(land.x,treadHeight(stairs,z),land.z+z);
    avatar.update(feet,Math.PI,run,.2,true,true,{speed:1.42,sample:()=>feet.y});
    const planted=point(i%2?'footL':'footR');
    assert.ok(Math.abs(planted.y-feet.y-.085)<.018);
  }
  feet.set(3,2,4);
  avatar.update(feet,0,0,dt,true,true,{pose:'sit',sit:1,seatHeight:.234});
  assert.ok(point('hips').y-feet.y<hip);
  assert.ok(feet.z-point('footL').z>.12);
  avatar.update(feet,0,0,dt,true,true,{pose:'fish'});
  const rod=group.getObjectByName('walk-fishing-rod');
  assert.ok(rod.visible);
  assert.ok(point('handL').distanceTo(point(rod.name))<1e-6);
  assert.ok(point('handR').distanceTo(point('handL'))<.18);
  assert.deepEqual(model.scale,scale);
  const release=t.mock.method(rod.geometry,'dispose');
  avatar.update(feet,0,0,dt,true,false);
  assert.ok(!rod.visible);
  avatar.dispose();
  assert.equal(release.mock.callCount(),1);
});
