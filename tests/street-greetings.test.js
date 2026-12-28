import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
import {readFile} from 'node:fs/promises';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {buildCozyPerson,disposeCozyPerson} from '../src/cozy-people.js';
import {cozyLook} from '../src/cozy-looks.js';
import {residentAppearance} from '../src/resident-appearance.js';
import {residentGesture} from '../src/life-gestures.js';
import {mountWheelchair,poseCozyWheelchair,wheelchairModel} from '../src/wheelchair-art.js';
import {residents} from '../src/citizens.js';
import {memorialIsland} from '../src/islands.js';
import {residentPhase} from '../src/life-data.js';
import {streetGreetings} from '../src/street-greetings.js';
import {createWalkers} from '../src/walkers.js';

const epoch=Date.UTC(2026,11,30);

test('strangers exchange delayed nods only at a shared street level, with a cooldown',()=>{
  const [a,b]=[residents[30],residents[32]];
  const point=new Vector3(-.65,1.7,0),other=new Vector3(.65,1.7,1.5);
  const greetings=streetGreetings();
  const sample=(time,enabled=true)=>{
    greetings.begin(time,enabled);
    return [greetings.pass(a,point,0),greetings.pass(b,other,Math.PI)];
  };
  sample(100);
  const [reply,first]=sample(260);
  assert(!reply && first && !first.familiar);
  assert(first.bearing>0);
  const [responding]=sample(420);
  assert(responding.bearing>0 && responding.at-first.at===290);
  for(let t=2200;t<24100;t+=200)assert.deepEqual(sample(t),[undefined,undefined]);
  sample(24200);
  assert(sample(24500).every(Boolean));
  assert(sample(24600,false).every(x=>!x));
  assert(sample(24700).every(x=>!x));
  other.y+=.8;
  sample(0); // Restart the test clock so the cooldown does not hide a false match.
  assert(sample(600).every(x=>!x));
  point.set(memorialIsland.x,1.7,memorialIsland.z);
  other.copy(point).add(new Vector3(.9,0,1.5));
  sample(1000);
  assert(sample(1600).every(x=>!x));
});

function observe(indices,states){
  const walkers=createWalkers({});
  walkers.setLife({epoch,states});
  const indicesInMesh=indices.map(i=>walkers.targets.findIndex(target=>target.person===residents[i]));
  const mesh=kind=>walkers.group.children.find(m=>m.userData.walker===kind && m.geometry.type==='SphereGeometry');
  const heads=mesh('people'),hands=mesh('limbs'),matrix=new Matrix4();
  const sample=(ms,reduced=false)=>{
    walkers.update(ms/1000,epoch+ms,reduced);
    return indicesInMesh.map((index,i)=>{
      const position=walkers.lookup(residents[indices[i]].id).clone();
      heads.getMatrixAt(index,matrix);
      const pitch=-new Vector3().setFromMatrixColumn(matrix,2).normalize().y;
      hands.getMatrixAt(index*2+1,matrix);
      return {position,pitch,handY:matrix.elements[13]-position.y};
    });
  };
  return {walkers,sample};
}

test('wheelchair commute and walking reply match the unmodified route and leave the wrist in place',()=>{
  const indices=[4,22];
  const states=indices.map(i=>residentPhase(residents[i],i,epoch,epoch+67000));
  const normal=observe(indices,states),still=observe(indices,states);
  let nod=0,wave=0;
  // Follow both real paths until they meet. A wider ring moves this encounter later.
  const until=Math.min(...states.map(s=>s.endsAt-epoch))-9000;
  for(let t=66000;t<until;t+=50){
    const [friend,chair]=normal.sample(t),[control,staticChair]=still.sample(t,true);
    assert.deepEqual(chair.position,staticChair.position);
    assert.deepEqual(friend.position,control.position);
    assert.equal(chair.handY,staticChair.handY);
    assert.equal(Math.abs(staticChair.pitch),0);
    assert.equal(Math.abs(control.pitch),0);
    if(!nod && chair.pitch>.08)nod=t;
    if(!wave && friend.handY>.99)wave=t;
    if(wave && t-wave>=600)break;
  }
  assert(nod && wave>nod && wave-nod<650);
});

test('opening a cutaway or enabling reduced motion immediately stops a greeting mid-stride',()=>{
  const indices=[30,31];
  const states=indices.map((n,i)=>({
    id:residents[n].id,phase:'commute-shop',from:residents[n].home,destination:'village-store',
    startsAt:epoch-2100*i,endsAt:epoch-2100*i+35000
  }));
  for(const reduced of [true,false]){
    const {walkers,sample}=observe(indices,states);
    for(let t=7900;t<8500;t+=40)sample(t);
    assert(sample(8500).some(actor=>actor.handY>.99));
    if(!reduced)walkers.setCutaway({id:'school',x:0,z:0,y:2,size:[7,7]});
    for(let t=8540;t<9540;t+=40)for(const actor of sample(t,reduced)){
      assert(actor.handY<.9);
      assert.equal(Math.abs(actor.pitch),0);
    }
  }
});

test('the bundled wheelchair rig nods with both wrists fixed, including an umbrella grip',async()=>{
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load=async name=>{
    const bytes=await readFile(new URL('../public/art/'+name+'.glb',import.meta.url));
    return (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene;
  };
  const [wardrobe,chair]=await Promise.all([load('cozy-wardrobe'),load(wheelchairModel)]);
  const person=residents[22],look=residentAppearance(person);
  const rig=buildCozyPerson(wardrobe,person,cozyLook(person,look.index),look);
  assert(mountWheelchair(rig,chair));
  rig.model.scale.setScalar(rig.scale);
  const gait={};
  for(const rainy of [false,true]){
    function sample(t){
      const gesture=residentGesture(gait,t,22,t,null,null,rainy,.6,false);
      rig.neck.rotation.y=gesture.yaw;
      poseCozyWheelchair(rig,rig.scale,gait,rainy);
      rig.model.updateMatrixWorld(true);
      return ['handL','handR'].map(name=>rig.model.getObjectByName(name).getWorldPosition(new Vector3()));
    }
    const rest=sample(-1);
    for(let i=0;i<50;i++){
      const wrists=sample(i/30);
      if(i===16)assert(rig.head.rotation.x>.15);
      for(let j=0;j<2;j++)assert(wrists[j].distanceTo(rest[j])<.0001);
    }
  }
  disposeCozyPerson(rig);
});
