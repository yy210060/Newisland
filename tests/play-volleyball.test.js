import test from 'node:test';
import assert from 'node:assert/strict';
import {Group} from 'three';
import {volleyball} from '../src/play/volleyball.js';
import {courtX,nets} from '../src/play/park.js';

function fixture(mode='practice',id='0'){
  const group=new Group(),auto=mode==='watch';
  const f={actors:[],poses:new Set(),hints:[],results:[]};
  const game=volleyball({id:'volleyball',group,mode,auto,roster:[{id}],en:true,
    status(s){f.hint=s;f.hints.push(s);},
    meter(n,label){assert.ok(label&&n>=0&&n<=1);f.timing=n;},
    finish(s,n){f.results.push([s,n]);},
    actor(i,x,y,z,yaw,pose){
      assert.ok(i<4&&Number.isFinite(x+y+z+yaw));
      assert.ok(Math.abs(x-courtX)<3.1&&Math.abs(z)<4.8&&z*(i<2?1:-1)>.38);
      f.poses.add(pose);
      f.actors[i]={x:x-courtX,y,z,pose};
    }});
  f.ball=group.getObjectByName('sports-ball').position;
  f.ring=group.getObjectByName('volleyball-target');
  f.tick=(input={},dt=1/60)=>game.step(dt,input);
  f.tick({},0);
  return f;
}

test('the service zone stays behind the line and a directional serve crosses above the tape',()=>{
  for(const x of [-1,1]){
    const f=fixture();
    for(let i=0;i<600;i++)f.tick({z:-1});
    assert.ok(f.actors[0].z>4.4&&f.hint.includes('Aim and serve'));
    f.tick({x,a:true,jump:true});
    assert.equal(f.actors[0].pose,'serve');
    for(let i=0;i<100&&f.ball.z>0;i++)f.tick();
    assert.ok(Math.abs(f.ball.z)<.1);
    assert.ok(f.ball.y>nets.volleyball+.147);
    assert.ok((f.ball.x-courtX)*x>.9);
  }
  const match=fixture('play');
  for(let i=0;i<490;i++)match.tick();
  assert.match(match.hint,/0 : 1  Serve timeout/);
});

test('the player can read a set, jump at the blue ring and turn an attack back across the net',()=>{
  const f=fixture();
  f.tick({a:true});
  let airborne=false,blocked=false;
  for(let i=0;i<360;i++){
    const p=f.actors[0],spot=f.ring.position;
    const blocking=f.hint.includes('Block');
    const keys=blocking?{x:spot.x-courtX-p.x,z:spot.z-p.z,jump:f.timing>.8&&!airborne}:
      f.hint.includes('Defend')?{x:f.ball.x-courtX-p.x,z:-1}:{};
    f.tick(keys);
    if(f.actors[0].pose==='block'&&f.actors[0].y>.2)airborne=true;
    if(airborne&&f.hint.includes('Defend')&&Math.abs(f.ball.z)<.001){
      assert.ok(f.ball.y>nets.volleyball);
      f.tick();
      assert.ok(f.ball.z<0);
      blocked=true;
      break;
    }
  }
  assert.ok(blocked);
});

test('a held pass can receive a serve but intercepting your own dig is a double contact',()=>{
  const f=fixture();
  f.tick({a:true});
  for(let i=0;i<900&&!f.hint.includes('Double contact');i++){
    if(!f.hint.includes('2/6')){f.tick();continue;}
    const p=f.actors[0],spot=f.ring.position;
    if(f.hint.includes('Partner'))f.tick({x:spot.x-courtX-p.x,z:spot.z-p.z,a:true});
    else f.tick({heldA:true});
  }
  assert.ok(f.poses.has('dig'));
  assert.match(f.hint,/Double contact/);
});

test('practice alternates service and reception, including a one-thumb pass and a targeted jumping spike',()=>{
  const f=fixture();
  let rounds=0,spikes=0;
  for(let i=0;i<12000&&!f.results.length;i++){
    const serve=f.hint.includes('Aim and serve'),spike=f.hint.includes('Spike now')&&f.timing>.68;
    if(serve)rounds++;
    f.tick({a:serve,heldA:true,b:spike,x:spike?1:0});
    const p=f.actors[0];
    if(p.pose==='hit'&&p.y>.39)spikes++;
  }
  assert.equal(rounds,3);
  assert.ok(spikes>0);
  assert.equal(f.results.length,1);
  const [,blue,red]=f.results[0][0].match(/Drills (\d+) : (\d+)/);
  assert.equal(+blue + +red,6);
});

test('two pairs rotate on side-outs, play distinct rallies and finish the short set once',()=>{
  const calls=new Set(),winners=new Set(),servers=new Set();
  for(const id of ['0','1','3','8']){
    const f=fixture('watch',id);
    const order=[0,3];
    let serving=0,last=-1;
    for(let i=0;i<18000&&!f.results.length;i++){
      if(f.hint.endsWith(' Serving')){
        const [a,b]=f.hint.split(' : ').map(x=>parseInt(x,10));
        if(a+b!==last){
          const index=f.actors.findIndex(p=>Math.abs(p.z)>4.4);
          const side=index<2?0:1;
          if(side!==serving)order[side]^=1;
          assert.equal(index,order[side]);
          servers.add(index);serving=side;last=a+b;
        }
      }
      f.tick();
    }
    for(let i=0;i<30;i++)f.tick();
    assert.equal(f.results.length,1);
    for(const hint of f.hints)calls.add(hint.split('  ').at(-1));
    const [,blue,red]=f.results[0][0].match(/Final (\d+) : (\d+)/);
    const lead=Math.max(+blue,+red);
    assert.ok(lead>=7&&(lead===11||Math.abs(blue-red)>=2));
    assert.equal(f.results[0][1],+blue);
    winners.add(+blue>+red);
    assert.equal(f.ring.visible,false);
  }
  assert.equal(winners.size,2);
  assert.equal(servers.size,4);
  for(const call of ['Dig','Set','Spike','Block','Tip','Into the net','Out'])assert.ok(calls.has(call),call);
});
