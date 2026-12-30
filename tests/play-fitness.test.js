import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {createGame} from '../src/play/fitness.js';

function run(id,auto=false){
  const group=new Group(),poses=new Set(),notes=new Set(),ends=[],actors=[];
  const game=createGame({group,id,en:auto,auto,mode:auto?'watch':'practice',
    actor(i,x,y,z,yaw,pose){
      assert.ok(Number.isFinite(x+y+z+yaw));
      poses.add(pose);actors[i]={x,y,z,pose};
    },
    status:s=>notes.add(s),finish:(s,n)=>ends.push([s,n])});
  const camera=new PerspectiveCamera(),focus=new Vector3();
  for(const aspect of [.5,2]){
    game.aim(camera,focus,aspect);
    assert.ok(camera.position.distanceTo(focus)>4);
  }
  const advance=(count,keys={})=>{for(let j=0;j<count;j++)game.step(1/60,keys);};
  return {group,advance,actors,poses,notes,ends};
}

test('resident street course includes successful gate, jump, grind and a single finish',()=>{
  const {advance,group,ends,notes}=run('skate',true);
  advance(1800);
  assert.ok(group.getObjectByName('skateboard-1'));
  assert.ok(notes.has('Grind +2'));
  assert.equal(ends.length,1);
  assert.equal(ends[0][1],10);
});

test('human rider steers and lifts the board before landing again',()=>{
  const {advance,group}=run('skate'),board=group.getObjectByName('skateboard-0');
  advance(1,{jump:true,a:true});advance(17,{x:1});
  assert.ok(board.position.y>.5&&board.position.x>.3);
  advance(37);
  assert.equal(board.position.y,0);
});

test('breathing follows the demonstrators and scores once per phase, only in the right direction',()=>{
  const auto=run('yoga',true);
  auto.advance(2405);assert.equal(auto.ends[0][1],10);
  const human=run('yoga');
  human.advance(242,{heldA:true});human.advance(242,{heldB:true});
  human.advance(240,{heldA:true,x:1});human.advance(240,{heldB:true,x:-1});
  assert.equal(human.ends[0][1],3);
});

test('frisbee partner returns actual throws, including a high throw and jump in the full game',()=>{
  const {advance,ends,poses}=run('frisbee',true);
  advance(3620);
  assert.ok(poses.has('jump')&&poses.has('throw'));
  assert.equal(ends.length,1);assert.ok(ends[0][1]>10);
  const human=run('frisbee'),disc=human.group.getObjectByName('flying-disc');
  human.advance(1,{a:true});human.advance(50);
  assert.ok(Math.abs(disc.position.z)<.25&&disc.position.y>1.5);
  human.advance(120);assert.ok(disc.position.z< -1);
});

test('wheelchair riders use a forward-facing adaptive course without a second set of wheels',()=>{
  const group=new Group(),cast=[];
  const game=createGame({id:'skate',group,auto:false,profile:{chair:true},roster:[null,{}],
    actor(i,x,y,z,yaw,pose){cast[i]={x,y,z,yaw,pose};},status(){},finish(){}});
  game.step(1/60,{});
  assert.ok(!group.getObjectByName('skateboard-0'));
  assert.ok(group.getObjectByName('skateboard-1'));
  assert.equal(cast[0].yaw,Math.PI);assert.equal(cast[0].y,0);
  game.step(1/60,{jump:true});assert.ok(cast[0].y>0);
});
