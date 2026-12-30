import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,PerspectiveCamera,Vector3} from 'three';
import {seaLevel} from '../src/ocean.js';
import {seaLanes} from '../src/offshore.js';
import {beachHeight} from '../src/beach.js';
import {groundById} from '../src/islands.js';
import {coastOrigin,createGame} from '../src/play/coast.js';
import {releaseArt} from '../src/play/art.js';

function start(id,auto=false,weather={},reduced=false,en=true) {
  const group=new Group(),actors=[],updates=[],results=[];
  const game=createGame({group,id,auto,weather,reduced,en,
    actor(i,x,y,z,angle,pose){actors[i]={x,y,z,angle,pose};},
    status(text){updates.push(text);},finish(label,n){results.push([label,n]);}});
  const tick=(keys={},n=1)=>{for(let i=0;i<n;i++)game.step(1/60,keys);};
  return {group,actors,updates,results,tick,aim:game.aim};
}
for(const id of ['swim','surf','shells']){
  test(id+' follows real terrain and remains inside the shipping lanes, including rain and still mode',()=>{
    const b=groundById.get('beach-island');
    assert.deepEqual(coastOrigin.toArray(),[b.x,seaLevel,b.z]);
    for(const [reduced,weather] of [[false,{wind:1.26,rain:true}],[true,{wind:0,night:true}]]){
      const {actors,tick,results,group,aim,updates}=start(id,true,weather,reduced,!reduced);
      const view=new PerspectiveCamera(),focus=new Vector3();
      let count=0;
      group.traverseVisible(obj=>{if(obj.isMesh)count++;});
      assert.ok(count<25,id+' uses '+count+' draws');
      for(let i=0;i<2100&&!results.length;i++){
        tick();
        assert.equal(actors.length,2);
        if(i%17)continue;
        for(const a of actors){
          assert.ok([a.x,a.y,a.z,a.angle].every(Number.isFinite));
          for(const line of seaLanes)assert.ok(Math.abs(coastOrigin.z+a.z-line.z)>5);
          if(id==='shells'){
            assert.ok(Math.abs(coastOrigin.y+a.y-beachHeight(a.z))<.001);
            assert.ok(a.z>2.5&&a.z<5);
          }else assert.ok(a.z>7.5&&a.z<18);
        }
        aim(view,focus,i%2?.46:1.7,!!(i%2));
        assert.ok(view.position.distanceTo(focus)>.1&&view.fov>38&&view.fov<95);
      }
      tick({},120);
      assert.equal(results.length,1);
      assert.equal(results[0][1],id==='swim'?6:4);
      assert.ok(updates.every(text=>text.length<(reduced?36:66)));
      releaseArt(group);
    }
  });
}
test('the first wave can be missed and caught on a later pass, then steering moves the board',()=>{
  const {actors,tick,updates}=start('surf');
  tick({},320);
  assert.equal(actors[0].pose,'sit');
  for(let i=0;i<300&&actors[0].pose==='sit';i++)tick({a:true});
  assert.equal(actors[0].pose,'crouch');
  tick({x:-1},52);
  assert.ok(actors[0].x<-1&&actors[0].z<16.8);
  tick({x:-1},150);
  assert.match(updates.at(-1),/Balance/);
  tick({heldB:true},80);
  assert.match(updates.at(-1),/100%/);
});
test('swim needs movement, a stroke adds propulsion, floating restores energy',()=>{
  const a=start('swim'),b=start('swim');
  a.tick({z:1,heldA:true},130);b.tick({z:1},130);
  assert.ok(a.actors[0].z<b.actors[0].z);
  const end=a.actors[0].z;
  a.tick({z:1,heldB:true},160);
  assert.equal(a.actors[0].z,end);
  assert.match(a.updates.at(-1),/100%/);
  assert.equal(a.results.length,0);
});
test('a container cannot be sorted on the sand or in a mismatched bin. The shell bed stays intact',()=>{
  const {tick,actors,updates,results,group}=start('shells');
  const visit=(x,z)=>{
    for(let i=0;i<200;i++){
      const dx=x-actors[0].x,dz=actors[0].z-z;
      if(Math.hypot(dx,dz)<.16)break;
      tick({x:dx*9,z:dz*9});
    }
  };
  visit(1.04,4.48);tick({a:true});tick({},24);
  tick({b:true});assert.match(updates.at(-1),/marked bin/);
  visit(1.61,2.72);tick({b:true});
  assert.match(updates.at(-1),/Bottles/);
  visit(-1.61,2.72);tick({b:true});tick({},20);
  assert.match(updates.at(-1),/^1\/4/);
  assert.equal(group.getObjectByName('shells-stay-on-the-beach').visible,true);
  assert.equal(results.length,0);
});
