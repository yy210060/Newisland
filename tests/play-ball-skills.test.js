import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {createGame} from '../src/play/sports.js';
import {courtX,courts,pitchX} from '../src/play/park.js';

function match(id,mode='practice'){
  const group=new Group(),notes=[],meters=[],players=[];
  const game=createGame({id,group,en:true,auto:mode==='watch',mode,
    actor(i,x,y,z,angle,pose){players[i]={x,y,z,pose};},
    meter(n,label){assert.ok(n>=0&&n<=1);meters.push({n,label});},
    status:s=>notes.push(s),finish(){}});
  const tick=(keys={},frames=1)=>{
    for(let i=0;i<frames;i++)game.step(1/60,keys);
  };
  tick();
  return {tick,game,meters,notes,players,group,ball:group.getObjectByName('sports-ball').position};
}

for(const id of ['football','basketball']){
  test(id+' allows both quick shots and a timed release with a visible charge meter',()=>{
    const {tick,meters,notes,players}=match(id);
    const shoot=id==='football'?{b:true}:{a:true};
    const hold=id==='football'?{heldB:true}:{heldA:true};
    tick({...shoot,...hold});tick(hold,38);
    assert.equal(meters.at(-1).label,'Aim 65%');
    assert.ok(Math.abs(meters.at(-1).n-.65)<.01);
    assert.equal(players[0].pose,'idle');
    tick();
    assert.ok(notes.includes('Great timing!'));
    assert.equal(meters.at(-1).label,'Stamina');
    tick({},70);
    assert.ok(notes.some(s=>s.startsWith(id==='football'?'Goal!':'Basket!')));
    const quick=match(id);
    quick.tick(shoot);
    assert.equal(quick.players[0].pose,id==='football'?'kick':'throw');
  });
}
test('sprinting costs stamina, and standing still restores it',()=>{
  const {tick,meters}=match('football');
  tick({jump:true,z:-1});tick({z:-1},40);
  const tired=meters.at(-1).n;
  assert.ok(tired<.8);
  tick({},100);
  assert.equal(meters.at(-1).n,1);
});
test('an uncontested jumper can score three, a miss can lead to a rebound',()=>{
  const f=match('basketball');
  f.tick({a:true,heldA:true});f.tick({heldA:true},20);f.tick({jump:true,heldA:true});f.tick({heldA:true},17);f.tick({},120);
  assert.ok(f.notes.some(s=>/Basket!  3 : 0/.test(s)));
  const watch=match('basketball','watch');
  watch.tick({},10800);
  assert.ok(watch.notes.includes('Rebound'));
  assert.ok(watch.notes.some(s=>s.includes('12s')));
  assert.ok(watch.notes.some(s=>s.includes('11s')));
});
test('badminton sends long and short serves into the opposite diagonal box',()=>{
  for(const short of [false,true]){
    const {tick,group,players}=match('badminton');
    tick(short?{b:true}:{a:true});
    const spot=group.getObjectByName('shuttle-landing');
    assert.ok(spot.visible);
    assert.ok(spot.position.x<courtX&&players[0].x>courtX);
    const depth=courts.badminton-spot.position.z;
    assert.ok(short?depth>1.38&&depth<2:depth>3.5&&depth<4.4);
  }
});
test('a badminton service fault awards the other side a point and service',()=>{
  const {tick,notes}=match('badminton','play');
  tick({x:-1},27);tick({a:true});tick({},80);
  assert.ok(notes.some(s=>s.includes('Service fault  0 : 1')));
  assert.ok(notes.at(-1).includes('Receive'));
});
test('portrait court cameras keep the far and near baselines between score and controls',()=>{
  for(const id of ['football','volleyball','basketball','badminton']){
    const {game}=match(id,'play'),view=new PerspectiveCamera(45,.6),focus=new Vector3();
    game.aim(view,focus,.6,false);view.lookAt(focus);view.updateProjectionMatrix();view.updateMatrixWorld();
    const field=id==='football',z=field?0:courts[id],length=field?8.3:id==='volleyball'?4.85:4.4;
    for(const sign of [1,-1]){
      const pos=new Vector3(field?pitchX:courtX,0,z+length*sign).project(view);
      assert.ok(pos.y>-.54&&pos.y<.59,id+' '+pos.y);
    }
  }
});

test('a match has a live serve clock but a learner can take their time',()=>{
  for(const mode of ['practice','play']){
    const f=match('badminton',mode);
    f.tick({},495);
    assert.equal(f.notes.some(note=>note.includes('Serve timeout')),mode==='play');
  }
});
