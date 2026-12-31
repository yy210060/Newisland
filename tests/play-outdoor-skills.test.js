import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {createGame as coast} from '../src/play/coast.js';
import {createGame as fitness} from '../src/play/fitness.js';

function play(engine,id){
  const f={group:new Group(),actors:[],notes:[]};
  const game=engine({id,group:f.group,en:true,mode:'practice',weather:{wind:0},auto:false,
    actor(i,x,y,z,angle,pose){f.actors[i]={x,y,z,pose};},
    meter(value,label){
      assert.ok(value>=0&&value<=1);
      f.level=value;f.label=label;
    },
    status:s=>f.notes.push(s),finish(){}});
  f.tick=(keys={},n=1)=>{for(let i=0;i<n;i++)game.step(1/60,keys);};
  return f;
}

test('four paced strokes earn a glide bonus and save energy versus four rushed strokes',()=>{
  const paced=play(coast,'swim'),rushed=play(coast,'swim');
  for(let i=0;i<180;i++){
    paced.tick({z:1,a:i%54===0});
    rushed.tick({z:1,a:i%34===0&&i<=102});
  }
  assert.equal(paced.label,'Energy');
  assert.ok(paced.level>rushed.level);
  assert.ok(paced.actors[0].z<rushed.actors[0].z);
  assert.ok(paced.notes.some(s=>s.includes('Glide streak 3')));
  paced.tick({heldB:true},90);
  assert.equal(paced.level,1);
});

test('crouching after a hard surf turn restores board stability',()=>{
  const f=play(coast,'surf');
  f.tick();
  for(let i=0;i<320&&f.actors[0].pose==='sit';i++)f.tick({heldA:true});
  f.tick({x:-1},110);
  assert.equal(f.label,'Balance');
  assert.ok(f.level<.85);
  f.tick({heldB:true},90);
  assert.equal(f.level,1);
});

test('a corrected beach sorting mistake counts as sorted, but loses first-try credit',()=>{
  const f=play(coast,'shells');
  const visit=(x,z)=>{
    for(let i=0;i<200;i++){
      const dx=x-f.actors[0].x,dz=f.actors[0].z-z;
      if(Math.hypot(dx,dz)<.16)break;
      f.tick({x:dx*9,z:dz*9});
    }
  };
  visit(1.04,4.48);f.tick({a:true});f.tick({},24);
  visit(1.61,2.72);f.tick({b:true});
  assert.match(f.notes.at(-1),/Plastic bottle/);
  assert.equal(f.level,0);
  visit(-1.61,2.72);f.tick({b:true});f.tick({},20);
  assert.equal(f.label,'Sorted');
  assert.equal(f.level,.25);
  assert.match(f.notes.at(-1),/First try 0\/1/);
});

test('skaters can restore push stamina by braking before a gate',()=>{
  const f=play(fitness,'skate');
  f.tick({heldA:true},48);
  assert.equal(f.label,'Stamina');
  assert.ok(f.level<.9);
  f.tick({z:-1},40);
  assert.equal(f.level,1);
});

test('one breath tap accommodates switch controls while a broken pose resets progress',()=>{
  const f=play(fitness,'yoga');
  f.tick({a:true});f.tick({},29);
  assert.equal(f.label,'In sync');
  assert.ok(Math.abs(f.level-.5)<.001);
  f.tick({x:1});
  assert.equal(f.level,0);
  f.tick({},70);
  assert.equal(f.level,1);
  assert.ok(f.notes.includes('In sync'));
});

test('missed return drops onto the lawn and is recoverable with assisted pickup',()=>{
  const f=play(fitness,'frisbee'),disc=f.group.getObjectByName('flying-disc');
  f.tick({a:true});f.tick({},199);
  assert.equal(f.label,'Catch timing');
  const progress=f.level;
  assert.ok(progress>0);
  f.tick({},30);
  assert.ok(f.level>progress);
  f.tick({},65);
  assert.ok(disc.position.y<.06);
  f.tick({heldB:true},90);
  assert.equal(f.actors[0].pose,'carry');
  assert.ok(disc.position.y>.6&&disc.position.z>2.5);
  f.tick({a:true});f.tick({},52);
  assert.ok(Math.abs(disc.position.z)<.3);
});
