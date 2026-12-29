import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {bridgePath,makeBridges,memorialGates,nearMemorialGate,memorialBlocked} from '../src/bridges.js';
import {memorialId} from '../src/memorial.js';
import {links} from '../src/islands.js';
import {islandFootways} from '../src/routes.js';
import {createWalkGround} from '../src/walk-ground.js';
import {createWalkRailings} from '../src/walk-railings.js';
import {createWalkCamera} from '../src/walk-camera.js';
import {streetTrails} from '../src/street-walk.js';
import {freeWalker} from '../src/free-walk.js';
import {makeLandmarks} from '../src/models.js';

const entrances=links.filter(([a,b])=>[a,b].includes(memorialId));
const right=axis=>new Vector3(axis.z,0,-axis.x);
function at({axis,position},depth,side=0){
  return position.clone().addScaledVector(axis,depth).addScaledVector(right(axis),side);
}
test('the two mainland approaches have opaque bilingual stop signs facing incoming visitors',()=>{
  const {group}=makeBridges();
  group.updateMatrixWorld(true);
  assert.equal(memorialGates.length,entrances.length);
  assert.equal(group.getObjectByName('memorial-entrances').children.length,2);
  for(const gate of memorialGates){
    const model=group.getObjectByName('memorial-gate-'+gate.area);
    const sign=model.getObjectByName('memorial-stop-sign');
    assert.equal(model.userData.island,memorialId);
    assert.equal(sign.userData.label,'請於此停步 / Please stop here');
    assert.equal(sign.material.transparent,false);
    const eye=at(gate,-2);
    eye.y+=1.05;
    const ray=new Raycaster(eye,sign.getWorldPosition(new Vector3()).sub(eye).normalize(),0,3);
    assert.equal(ray.intersectObject(model)[0]?.object,sign);
    for(const x of [-.65,0,.65]){
      const ankle=at(gate,-1,x);
      ankle.y+=.20;
      ray.set(ankle,gate.axis);
      assert.ok(ray.intersectObject(model).length);
    }
  }
});
test('the warning comes before the shore boundary without closing any other pedestrian route',()=>{
  const ground=createWalkGround([]);
  for(const [a,b] of entrances){
    const area=a===memorialId?b:a;
    const gate=memorialGates.find(g=>g.area===area);
    const path=bridgePath(a,b);
    if(a===memorialId)path.reverse();
    const [approach,middle]=path;
    assert.ok(nearMemorialGate(approach)===gate);
    assert.ok(!memorialBlocked(approach.x,approach.z));
    assert.ok(!ground.sample(middle.x,middle.z));
    assert.ok(gate.axis.dot(middle.clone().sub(approach).normalize())>.8);
    const stop=at(gate,-.37);
    assert.ok(ground.sample(stop.x,stop.z,stop.y,area));
    assert.ok(!memorialBlocked(stop.x,stop.z));
    for(const side of [-.72,0,.72]){
      const p=at(gate,-.35,side);
      assert.ok(memorialBlocked(p.x,p.z));
      assert.equal(nearMemorialGate(p),gate);
    }
    assert.equal(nearMemorialGate(at(gate,-3.3)),gate);
    for(const p of [at(gate,-3.5),at(gate,.4),at(gate,-1,1.8),at(gate,-.4).setY(4.6)]){
      assert.equal(nearMemorialGate(p),undefined);
    }
    for(const [s,e] of islandFootways(area)){
      const steps=Math.ceil(s.distanceTo(e)/.05);
      for(let i=0;i<=steps;i++){
        const point=s.clone().lerp(e,i/steps);
        assert.ok(!memorialBlocked(point.x,point.z),area+' '+point.toArray());
      }
    }
  }
});

test('walkers see both signs from the real pavement, stop even when sprinting diagonally and cannot go around',()=>{
  const bridges=makeBridges().group,landmarks=makeLandmarks(()=>{});
  const solids=[landmarks,bridges];
  for(const group of solids)group.updateMatrixWorld(true);
  const railing=createWalkRailings(solids);
  const ground=createWalkGround(streetTrails(),landmarks,(x,y,z,area)=>
    railing(x,y,z)||((area==='justice'||area==='expression')&&memorialBlocked(x,z)));
  const walker=freeWalker(ground,createWalkCamera(solids));
  const ray=new Raycaster();
  const face=(target,offset=0)=>walker.turn(
    Math.atan2(target.x-walker.feet.x,walker.feet.z-target.z)-walker.heading+offset,0);
  for(const [a,b] of entrances){
    const area=a===memorialId?b:a;
    const gate=memorialGates.find(g=>g.area===area);
    const path=bridgePath(a,b);
    if(a===memorialId)path.reverse();
    const [approach,middle]=path;
    const ways=islandFootways(area);
    const [corner]=ways.find(([,v])=>v.equals(approach));
    const [start]=ways.find(([,v])=>v.equals(corner));
    walker.select({island:area,id:area,points:[start,corner]});
    assert.equal(nearMemorialGate(walker.feet),undefined);
    walker.held.add('forward');
    for(let i=0;i<120 && walker.feet.distanceTo(corner)>.085;i++)walker.step(1/30);
    assert.ok(walker.feet.distanceTo(corner)<.09,area+' sidewalk');
    assert.equal(nearMemorialGate(walker.feet),gate);
    const sign=bridges.getObjectByName('memorial-gate-'+area).getObjectByName('memorial-stop-sign');
    const eye=walker.feet.clone().add(new Vector3(0,1.05,0));
    const target=sign.getWorldPosition(new Vector3());
    ray.set(eye,target.clone().sub(eye).normalize());
    ray.far=eye.distanceTo(target)+.01;
    assert.ok(ray.intersectObjects(solids)[0]?.object===sign,area+' sight line');
    // W and Shift+W+A/D. Rotate the camera to aim each diagonal at an
    // outer rail and use long frames to test collision subdivision.
    for(const side of [0,-1,1]){
      walker.select({island:area,id:area,points:[corner,gate.position]});
      walker.held.add('forward');
      if(side){
        walker.held.add('fast');
        walker.held.add(side<0?'left':'right');
        face(at(gate,0,.60*side),-side*Math.PI/4);
      }
      for(let frame=0;frame<18;frame++){
        walker.step(side ? .33 : .1);
        assert.equal(walker.area,area);
        assert.equal(nearMemorialGate(walker.feet),gate);
        assert.equal(memorialBlocked(walker.feet.x,walker.feet.z),false);
      }
      const depth=walker.feet.clone().sub(gate.position).dot(gate.axis);
      assert.ok(depth<=-.36 && depth>-.42,area+' stopped '+depth);
      if(!side)continue;
      // Slide past each post on the land side, then try to get onto the
      // bridge from its edge. The shore limit must still stop the walker.
      walker.held.clear();
      walker.held.add('forward');
      walker.held.add('fast');
      face(at(gate,-.55,side*1.45));
      for(let frame=0;frame<7;frame++)walker.step(.1);
      assert.ok(Math.abs(walker.feet.clone().sub(gate.position).dot(right(gate.axis)))>gate.half);
      for(let frame=0;frame<24;frame++){
        face(middle);
        walker.step(.28);
        assert.equal(walker.area,area);
        assert.ok(walker.feet.distanceTo(middle)>2.4);
      }
    }
  }
});
