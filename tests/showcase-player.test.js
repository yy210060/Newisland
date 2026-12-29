import test from 'node:test';
import assert from 'node:assert/strict';
import {scenes} from '../src/showcase-camera.js';
import {createShowcase} from '../src/showcase-player.js';

function prepare(still=false){
  const cuts=[],states=[],fades=[];
  const player=createShowcase(scenes,still,(_,index)=>cuts.push(index),
    (stopped,ended)=>states.push([stopped,ended]),value=>fades.push(value));
  return {player,cuts,states,fades};
}

test('one minute of map time plays each shot once and holds the night panorama',()=>{
  const {player,cuts,states,fades}=prepare();
  for(let time=0;time<=60000;time+=20)player.step(time);
  assert.deepEqual(cuts,[0,1,2,3,4,5,6,7,8]);
  assert.deepEqual(states,[[false,false],[true,true]]);
  assert.equal(player.progress,1);
  assert(Math.max(...fades)>.95);
  assert.equal(fades.at(-1),0);
  player.pause(false);
  assert.equal(player.index,0);
  assert.equal(player.progress,0);
});
test('a reduced motion visit can step through every still without a dissolve',()=>{
  const {player,fades}=prepare(true);
  for(let i=0;i<9;i++){
    assert.equal(player.index,i);
    assert.equal(player.step(7000*i),false);
    assert.equal(player.progress,i===8?1:.5);
    player.seek(1);
  }
  assert.equal(player.index,8);
  assert.equal(fades.length,0);
  player.seek(-1);
  assert.equal(player.index,7);
});
test('pause clears a partial fade and the hidden interval is excluded',()=>{
  const {player,fades}=prepare();
  player.step(0);
  player.step(6900);
  assert(fades.at(-1)>.5);
  player.pause(true);
  assert.equal(fades.at(-1),0);
  player.pause(false);
  player.step(50000);
  assert.equal(player.index,0);
  player.resetClock();
  player.step(80000);
  assert.equal(player.index,0);
  player.step(80300);
  assert.equal(player.index,1);
});
