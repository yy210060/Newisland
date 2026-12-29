import assert from 'node:assert/strict';
import test from 'node:test';
import {Group,PerspectiveCamera,Raycaster,Vector3} from 'three';
import {scenes,showcaseShot} from '../src/showcase-camera.js';
import {dailyIslands,groundById,mainMapIslands,memorialIsland,ranges} from '../src/islands.js';
import {scenicViews} from '../src/scenic-views.js';
import {makeLandmarks} from '../src/models.js';
import {elevation} from '../src/terrain.js';
import {railFrame} from '../src/rail-geometry.js';
import {towerTop} from '../src/tower-layout.js';

const aspects=[.38,.49,.65,1,1.3,1.78,2.36];
const clearance=p=>Math.hypot(p.x-memorialIsland.x,p.z-memorialIsland.z);
function framed(point,view,padding=0){
  const p=point.project(view);
  return Math.abs(p.x)<1-padding&&Math.abs(p.y)<1-padding&&Math.abs(p.z)<1;
}

test('the minute-long film is bilingual, camera-stable, and stays outside the memorial',()=>{
  assert.equal(scenes.length,9);
  assert.equal(scenes.reduce((sum,s)=>sum+s.duration,0),60);
  const view=new PerspectiveCamera(),focus=new Vector3();
  for(const [i,scene] of scenes.entries()){
    assert.ok(scene.duration>=6&&scene.duration<=9);
    assert.match(scene.title,/\p{Script=Han}/u);
    assert.doesNotMatch(scene.en,/\p{Script=Han}/u);
    assert.ok(['dawn','noon','dusk','night'].includes(scene.time));
    assert.ok(i===8?scene.scale===1:scene.scale>=2.55);
    for(const aspect of aspects){
      const last=view.quaternion.clone();
      for(let frame=0;frame<=120;frame++){
        const t=frame/120;
        showcaseShot(i,t,aspect,null,view,focus);
        assert.ok(clearance(view.position)>12&&clearance(focus)>10);
        assert.ok(view.position.y>2);
        assert.ok(view.near>0&&view.near<view.position.distanceTo(focus));
        const target=focus.clone().project(view);
        assert.ok(Math.hypot(target.x,target.y)<1e-6&&Math.abs(target.z)<1);
        if(frame)assert.ok(view.quaternion.angleTo(last)<.03);
        last.copy(view.quaternion);
      }
      const end=view.matrixWorld.clone();
      showcaseShot(i,0,aspect,null,view,focus);
      showcaseShot(i,1,aspect,null,view,focus);
      assert.ok(view.matrixWorld.equals(end));
    }
  }
});

test('every coastal rail heading keeps the complete lead cab visible and the lens offshore',()=>{
  const view=new PerspectiveCamera(),focus=new Vector3(),car=new Group(),p=new Vector3();
  for(let j=0;j<850;j++){
    const {position,forward,normal}=railFrame(j/850);
    car.position.copy(position);
    car.rotation.set(-Math.asin(forward.y),Math.atan2(forward.x,forward.z),0,'YXZ');
    for(const aspect of aspects)for(const t of [0,.5,1]){
      showcaseShot(1,t,aspect,car,view,focus);
      assert.ok(clearance(view.position)>12&&clearance(focus)>10);
      assert.ok(p.copy(view.position).sub(position).dot(normal)>4);
      for(const x of [-.46,.46])for(const y of [0,1.11])for(const z of [-1.25,1.25]){
        assert.ok(framed(p.set(x,y,z).applyMatrix4(car.matrixWorld),view,.05));
      }
    }
  }
});

test('the spire, wheel, sunset and final island outlines fit tall phones and wide screens',()=>{
  const view=new PerspectiveCamera(),focus=new Vector3(),p=new Vector3(),sun=new Vector3();
  for(const aspect of aspects){
    for(let j=0;j<=50;j++){
      const t=j/50;
      showcaseShot(3,t,aspect,null,view,focus);
      for(const y of [1.65,towerTop])for(const x of [-2,2])for(const z of [-2,2]){
        assert.ok(framed(p.set(focus.x+x,y,focus.z+z),view,.11));
      }
      showcaseShot(4,t,aspect,null,view,focus);
      for(let a=0;a<Math.PI*2;a+=.2){
        assert.ok(framed(p.set(focus.x+2.76*Math.cos(a),4.56+2.76*Math.sin(a),focus.z+.27),view,.08));
      }
      for(const z of [-.5,0,.5]){
        sun.set(-.88,.09,z).normalize();
        showcaseShot(7,t,aspect,null,view,focus,sun);
        p.set(focus.x,0,focus.z).addScaledVector(sun,422);
        assert.ok(framed(p,view,.12));
      }
    }
    showcaseShot(8,1,aspect,null,view,focus);
    for(const island of [...mainMapIslands,...dailyIslands,...ranges]){
      for(let a=0;a<Math.PI*2;a+=.1){
        const r=island.radius*1.1;
        for(const y of [0,island.peak??6]){
          assert.ok(framed(p.set(island.x+r*Math.cos(a),y,island.z+r*island.along*Math.sin(a)),view,.08));
        }
      }
    }
  }
});

test('landmark camera tracks stay above terrain with a clear sightline past the street furniture',()=>{
  const landmarks=makeLandmarks(),ray=new Raycaster(),view=new PerspectiveCamera(),focus=new Vector3();
  landmarks.updateMatrixWorld(true);
  for(const [i,id] of [[0,'soochow'],[2,'children'],[3,'mall-island'],[4,'leisure-island'],[5,'qixing'],[6,'tashan']]){
    const island=scenicViews.get(id)?.island??groundById.get(id);
    const area=landmarks.children.find(gr=>gr.position.x===island.x&&gr.position.z===island.z);
    assert.ok(area);
    for(const aspect of [.45,1.8])for(let frame=0;frame<=10;frame++){
      showcaseShot(i,frame/10,aspect,null,view,focus);
      const eye=view.position;
      assert.ok(eye.y>elevation(eye.x-island.x,eye.z-island.z,island)+.45);
      ray.setFromCamera({x:0,y:0},view);
      ray.far=eye.distanceTo(focus)*.82;
      assert.ok(!ray.intersectObject(area).some(h=>h.object.material.visible!==false),id);
    }
  }
});
