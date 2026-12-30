import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {createGame} from '../src/play/venues.js';
import {releaseArt} from '../src/play/art.js';

function setup(id,opts={}){
  const ctx={id,en:false,group:new Group(),weather:{},profile:{home:{},outfit:0,friends:[]},
    actor(...args){assert.ok(args.slice(1,5).every(Number.isFinite));},
    status(t){ctx.text=t;},finish(t,n=1){ctx.finished={t,n};},snapshot(){ctx.snaps=(ctx.snaps||0)+1;},...opts};
  const game=createGame(ctx),view=new PerspectiveCamera(),focus=new Vector3();
  ctx.step=(input={},dt=.03)=>game.step(dt,{x:0,z:0,...input});
  ctx.check=()=>{
    for(const aspect of [.58,1.6])for(const first of [false,true]){
      game.aim(view,focus,aspect,first);
      assert.ok(Number.isFinite(view.position.distanceTo(focus))&&view.position.distanceTo(focus)>0);
    }
    assert.ok(ctx.group.children.length>0);
    releaseArt(ctx.group);
  };
  return ctx;
}
function watch(ids){
  for(const id of ids)test(id+' residents can finish without a player',()=>{
    const s=setup(id,{auto:true,en:true});
    for(let i=0;i<4000&&!s.finished;i++)s.step();
    assert.ok(s.finished,s.text);s.check();
  });
}
watch(['cinema','lookout']);
test('ticket changes show, selects a seat and plays the matching film',()=>{
  const s=setup('cinema');s.step({b:true,x:1});
  assert.match(s.text,/晚場.*座 4/);s.step({a:true});
  assert.match(s.text,/放映中/);s.step({b:true});
  assert.match(s.text,/座 4/);s.check();
});
test('a photo is exported on demand but requires correct framing for credit',()=>{
  const s=setup('lookout');s.step({jump:true});
  assert.equal(s.snaps,1);assert.match(s.text,/再靠近/);s.check();
});
watch(['restaurant','shop','cafe']);
test('a shopkeeper must give the correct change, not just submit repeatedly',()=>{
  const s=setup('shop');
  s.step({a:true});s.step({b:true});s.step({b:true,a:true});
  s.step({a:true});s.step();assert.match(s.text,/確認/);s.check();
});
watch(['police','library','classroom','hospital','fire','groundcrew']);
test('a pupil gets the article behind the privacy question and may retry',()=>{
  const s=setup('classroom');
  s.step({a:true});s.step();assert.match(s.text,/再想想/);
  for(let i=0;i<45;i++)s.step();
  s.step({x:-1,a:true});s.step();assert.match(s.text,/第16條/);s.check();
});
watch(['home']);
test('home remembers wall, light, TV and wardrobe and invites an existing friend',()=>{
  const people=new Set();
  const s=setup('home',{actor:(index,x,y,z,yaw,pose,strength,id)=>{if(index===1)people.add(id);}});
  s.profile.friends.push('resident-01');
  const h=setup('home',{profile:s.profile,actor:s.actor});
  for(let i=0;i<8;i++){
    if(i){h.step({x:1});h.step();}
    h.step({a:true});
  }
  assert.equal(h.profile.outfit,1);
  assert.equal(h.profile.home.lamp,false);
  assert.equal(h.profile.home.tv,true);
  assert.equal(h.profile.home.wall,1);
  assert.ok(people.has('resident-01'));
  h.check();s.check();
});
test('watching a resident does not overwrite visitor settings',()=>{
  const profile={friends:[],home:{lamp:false,sheet:2},outfit:3};
  const s=setup('home',{profile,auto:true});
  for(let i=0;i<1100&&!s.finished;i++)s.step();
  assert.deepEqual(profile,{friends:[],home:{lamp:false,sheet:2},outfit:3});
  s.check();
});
test('J leaves home, while the desk actions use A and B',()=>{
  const s=setup('home');s.step();assert.match(s.text,/J 離家/);
  for(let i=0;i<4;i++)s.step({b:true});
  s.step({a:true});assert.match(s.text,/第1條/);
  s.step({b:true});assert.match(s.text,/第24條/);
  s.step({jump:true});assert.ok(s.finished);s.check();
});
test('the hospital desk respects privacy instead of publishing a diagnosis',()=>{
  const s=setup('hospital');s.step({x:1,a:true});s.step();assert.match(s.text,/只顯示號碼/);s.check();
});
test('the fire exercise requires the stop line, all three targets and final roll call',()=>{
  const s=setup('fire');
  s.step({a:true});s.step({a:true});s.step();
  assert.match(s.text,/白線/);
  for(let i=0;i<87;i++)s.step({z:1});
  s.step({a:true});s.step();assert.match(s.text,/噴水/);
  for(let i=0;i<32;i++)s.step({heldA:true});
  for(let i=0;i<25;i++)s.step({x:1});
  for(let i=0;i<32;i++)s.step({heldA:true});
  for(let i=0;i<50;i++)s.step({x:-1});
  for(let i=0;i<32;i++)s.step({heldA:true});
  assert.match(s.text,/點名/);
  assert.equal(s.finished,undefined);
  for(let i=0;i<48;i++)s.step();
  s.step({a:true});assert.ok(s.finished);s.check();
});
