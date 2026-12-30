import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Group,MathUtils,MeshBasicMaterial,PerspectiveCamera,Scene,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {session,prepareSession} from '../src/play/session.js';
import {catalog} from '../src/play/catalog.js';
import {fresh} from '../src/play/passport.js';
import {createTransit} from '../src/transport.js';

const entries=catalog(true).items.filter(e=>['travel','coast'].includes(e.engine));
const transit=createTransit(()=>{});
const world={scene:new Scene(),transit,weather(){return {wind:.63,rain:true,night:true};}};
world.scene.add(transit.group,transit.infrastructure);

async function outing(id,mode='play'){
  const entry=entries.find(e=>e.id===id);
  const engine=await prepareSession(entry,world);
  const profile=fresh(),out={status:'',results:[]};
  const game=session({entry,engine,profile,mode,world,walker:{},en:true,reduced:true,
    status(text){out.status=text;},result(label,peer,auto){out.results.push({label,peer,auto});}});
  const group=world.scene.children.at(-1);
  const camera=new PerspectiveCamera(),focus=new Vector3();
  function aim(first){
    if(first)game.toggle();
    game.aim(camera,focus,first?.42:1.77);camera.updateMatrixWorld(true);
    if(first)game.toggle();
    const point=focus.clone().project(camera);
    assert.ok(Math.hypot(point.x,point.y)<1e-6&&Math.abs(point.z)<1,id+' view misses focus');
  }
  return {out,group,game,aim,profile};
}

for(const {id,engine} of entries)test(id+' completes watch mode and releases the scene without recording a visit',async()=>{
  const {game,group,out,aim,profile}=await outing(id,'watch');
  try{
    for(let tick=0;tick<1500&&!game.ended;tick++){
      game.step(.08);
      if(tick%20===0){aim(true);aim(false);}
    }
    assert.equal(game.ended,true,id+' stalled at '+out.status);
    assert.equal(out.results.length,1);
    assert.ok(out.results[0].auto);
    assert.deepEqual(profile.records,{});
    assert.ok(group.getObjectByName('activity-players').count>0);
  }finally{game.dispose();}
  assert.equal(group.parent,null);
  if(engine==='travel')assert.equal(transit.seconds,0);
});
test('the uploaded 42-cabin wheel rides independently of a stationary world and restores its render source',async()=>{
  // Parse the actual mesh and hierarchy. No browser texture decoder is
  // needed for this transform/ownership test.
  const file=await readFile(new URL('../public/art/atlas-ferris-wheel.glb',import.meta.url));
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(()=>({
    name:'geometry-only',loadMaterial:async()=>new MeshBasicMaterial()
  }));
  const {scene:model}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'');
  const original=transit.moving.get('wheel'),testWheel=new Group();
  testWheel.position.copy(original.position);testWheel.add(model);
  transit.moving.set('wheel',testWheel);
  const {game,group,aim}=await outing('wheel');
  try{
    const cabin=group.getObjectByName('occupied-gondola'),wheel=group.getObjectByName('outing-wheel');
    const rotor=wheel.getObjectByName('rotor');
    assert.equal(rotor.children.filter(c=>/^cabin_/.test(c.name)).length,42);
    assert.equal(testWheel.visible,false);
    const initial=cabin.position.clone();
    for(let j=0;j<45;j++)game.step(.06);
    assert.ok(initial.distanceTo(cabin.position)>1.1);
    const still=cabin.position.clone();
    game.paused=true;
    for(let j=0;j<10;j++)game.step(.05);
    assert.ok(cabin.position.equals(still));game.paused=false;
    game.step(.05);assert.ok(!cabin.position.equals(still));
    const hidden=rotor.children.find(c=>/^cabin_/.test(c.name)&&!c.visible);
    const pivot=hidden.getWorldPosition(new Vector3());
    assert.ok(Math.abs(pivot.y-cabin.position.y-.16)<1e-6);
    assert.ok(Math.abs(cabin.position.z-original.position.z)<.01);
    aim(true);aim(false);
  }finally{
    game.dispose();transit.moving.set('wheel',original);
  }
  assert.equal(testWheel.visible,true);
  assert.equal(model.getObjectByName('rotor').rotation.z,0);
});

for(const {id} of entries.filter(e=>e.engine==='travel'))test(id+' responds to player input and records one visit',async()=>{
  const {game,group,aim,out,profile}=await outing(id);
  try{
    const vehicle=group.getObjectByName(id==='wheel'?'occupied-gondola':'driver-'+id);
    assert.ok(vehicle);
    const start=vehicle.position.clone();
    for(let n=0;n<2500&&!game.ended;n++){
      game.input.z=1;
      game.input.a=/Open doors|Close doors|Dock|Park|Fly,|Land now/.test(out.status);
      game.step(.06);
      if(n===100){assert.ok(vehicle.position.distanceTo(start)>1);aim(false);aim(true);}
    }
    assert.ok(game.ended,id+' stalled at '+out.status);
    assert.equal(profile.records[id].visits,1);
    assert.equal(out.results[0].auto,false);
  }finally{game.dispose();}
});
for(const id of ['surf','swim','shells'])test(id+' can be completed with the session controls in portrait',async()=>{
  const {game,group,out,profile}=await outing(id);
  const marker=group.getObjectByName('next-target'),crew=group.getObjectByName('activity-players');
  const camera=new PerspectiveCamera(),focus=new Vector3();
  try{
    for(let i=0;i<1200&&!game.ended;i++){
      game.aim(camera,focus,.43);camera.updateMatrixWorld();
      const target=marker.position.clone().add(group.position).project(camera);
      if(marker.visible)assert.ok(Math.abs(target.x)<1.03&&Math.abs(target.y)<1,id+' marker lost');
      // The first actor's first part is the foot shadow, or the torso
      // centre while swimming. Aim one stroke ahead of the body.
      const m=crew.instanceMatrix.array;
      const x=id==='surf'?group.getObjectByName('longboard').position.x:m[12];
      const z=m[14];
      const dx=marker.position.x-x,dz=z-marker.position.z;
      game.input.x=MathUtils.clamp(dx*2,-1,1);
      game.input.z=id==='surf'?0:MathUtils.clamp(dz*2,-1,1);
      game.input.heldA=id!=='shells';
      game.input.a=id==='shells'&&Math.hypot(dx,dz)<.73;
      game.input.b=game.input.a;
      game.step(.04);
    }
    assert.ok(game.ended,id+' '+out.status);
    assert.ok(profile.records[id].best>0);
  }finally{game.dispose();}
});
