import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {createGame} from '../src/play/sports.js';
import {makePark,pitchX} from '../src/play/park.js';

function fixture(id,auto){
  const group=new Group(),park=makePark();
  new Group().add(park,group);
  const poses=new Set(),notes=new Set(),ends=[],actors=[];
  const game=createGame({id,group,en:auto,auto,mode:auto?'watch':'practice',
    actor(i,x,y,z,yaw,pose){
      assert.ok(i<12&&Number.isFinite(x+y+z+yaw)&&Math.abs(x)<13&&Math.abs(z)<16);
      poses.add(pose);actors[i]={x,y,z,pose};
    },
    status:s=>notes.add(s),finish:s=>ends.push(s)});
  game.step(0,{});
  for(const aspect of [.48,1.9]){
    const camera=new PerspectiveCamera(),target=new Vector3();
    game.aim(camera,target,aspect);
    assert.ok(camera.position.distanceTo(target)>5 && camera.fov>20);
  }
  return {game,actors,notes,ends,poses,park,ball:group.getObjectByName('sports-ball')};
}

for(const [id,required] of Object.entries({football:['kick','reach','cheer'],basketball:['throw','jump','cheer'],track:['run','reach','crouch'],volleyball:['serve','hit','cheer'],badminton:['serve','hit','cheer']})){
  test(id+' residents can play a complete match, including scoring and celebration',()=>{
    const {game,poses,ends}=fixture(id,true);
    for(let i=0;i<5500;i++)game.step(.033,{});
    for(const pose of required)assert.ok(poses.has(pose),pose);
    assert.equal(ends.length,1);
    game.dispose?.();
  });
}
test('a practice shot reaches the elastic net; a pass instead moves towards the wing',()=>{
  const {game,ball,park}=fixture('football',false);
  const net=park.getObjectByName('goal-net--1'),attr=net.geometry.attributes.position;
  const before=attr.array.slice();
  game.step(.016,{b:true});
  for(let i=0;i<48;i++)game.step(.02,{});
  assert.ok(ball.position.z< -8.2);
  assert.notDeepEqual(attr.array,before);
  game.dispose();
  assert.deepEqual(attr.array,before);
  const pass=fixture('football',false);
  pass.game.step(.02,{a:true,x:-1});
  for(let i=0;i<12;i++)pass.game.step(.02,{});
  assert.ok(pass.ball.position.x<pitchX-1);
});
test('human practice requires an active serve, jump, shot or start',()=>{
  for(const id of ['basketball','volleyball','badminton','track']){
    const {game,poses,actors}=fixture(id,false);
    for(let i=0;i<108;i++)game.step(.03,{});
    const z=actors[0].z;
    game.step(.02,{a:true,jump:true});
    for(let i=0;i<10;i++)game.step(.03,{});
    assert.ok(actors[0].y>0);
    if(id==='track')assert.ok(actors[0].z<z);
    else assert.ok(poses.has(id==='basketball'?'throw':'serve'));
  }
});

test('the shared walking session maps forward-right to negative Z and positive X on every court',async()=>{
  const {session}=await import('../src/play/session.js');
  const {fresh}=await import('../src/play/passport.js');
  const {Scene,Matrix4}=await import('three');
  for(const id of ['football','basketball','volleyball','badminton']){
    for(const mode of ['play','practice']){
      const world={scene:new Scene(),weather:()=>({})};
      const game=session({entry:{id,engine:'field'},mode,world,engine:{createGame},walker:{},profile:fresh(),status(){},result(){}});
      const player=world.scene.getObjectByName('activity-players');
      function feet(){
        const m=new Matrix4();player.getMatrixAt(0,m);
        return new Vector3().setFromMatrixPosition(m);
      }
      game.step(1/60);const start=feet();
      game.input.z=1;game.input.x=1;
      for(let i=0;i<10;i++)game.step(1/60);
      const p=feet();assert.ok(p.x>start.x&&p.z<start.z,id);
      const focus=new Vector3(),camera=new PerspectiveCamera();
      game.aim(camera,focus,.6);const far=camera.position.distanceTo(focus);
      game.toggle();game.aim(camera,focus,.6);
      assert.ok(camera.position.distanceTo(focus)<far);
      game.dispose();
      assert.equal(world.scene.children.length,0);
    }
  }
});
