import test from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,PerspectiveCamera,Scene,Vector3} from 'three';
import {fishingSites} from '../src/fishing-sites.js';
import {shoreCast} from '../src/shore-cast.js';
import {seaLevel} from '../src/ocean.js';
import {angling,shoal} from '../src/angling.js';
import {habitatPools} from '../src/fish-journal.js';

function start(site){
  const scene=new Scene(),feet=new Vector3(site.x,site.y,site.z);
  const tip=feet.clone().add(new Vector3(.18,1.8,.72));
  const walker={feet,avatar:{
    update(position,heading,speed,dt,visible,still,motion){
      assert.ok(Math.cos(heading-site.heading)>.91);
      assert.equal(visible,true);
      assert.equal(motion.pose,'fish');
      assert.ok(Number.isFinite(motion.castMotion.reel));
      assert.equal(speed,0);
    },
    rodTip(out){return out.copy(tip);}
  }};
  const rig=shoreCast(scene,walker,site);
  const byName=id=>scene.getObjectByName('shore-'+id);
  return {scene,feet,tip,rig,line:byName('line'),float:byName('float'),mouth:byName('catch')};
}

test('a single scene owns the connected line, moving float, live catch and return to water',()=>{
  for(const site of fishingSites){
    const {scene,feet,tip,rig,line,float,mouth}=start(site);
    const game=angling(()=>0,site.habitat);
    function tick(dt=.08){
      game.tick(dt,false);
      const s=game.state();
      rig.update(s,shoal[s.fish],dt,false);
      const joint=new Matrix4();
      line.getMatrixAt(0,joint);
      assert.ok(new Vector3(0,-.5,0).applyMatrix4(joint).distanceTo(tip)<.001);
      const end=s.phase==='caught'?mouth.position:float.position.clone().add(new Vector3(0,.345,0));
      line.getMatrixAt(line.count-1,joint);
      assert.ok(new Vector3(0,.5,0).applyMatrix4(joint).distanceTo(end)<.001);
    }
    tick();game.act();
    for(let i=0;i<12;i++)tick();
    assert.equal(game.state().phase,'waiting');
    assert.ok(Math.abs(float.position.y-seaLevel)<.04);
    for(let i=0;i<18;i++)tick();
    assert.equal(game.state().phase,'bite');
    assert.ok(float.position.y<seaLevel-.24);
    game.act();tick();
    assert.ok(mouth.visible&&float.visible);
    assert.equal(mouth.children[0].name,'fish-'+habitatPools[site.habitat][0]);
    for(let i=0;i<20&&game.state().phase==='reeling';i++){
      const {load,pull}=game.state();
      game.act(load+pull>100);tick();
    }
    for(let i=0;i<10;i++)tick();
    assert.equal(game.state().phase,'caught');
    assert.ok(!float.visible&&mouth.visible&&mouth.position.y>feet.y+1);
    game.act();tick();
    assert.ok(mouth.visible);
    for(let i=0;i<9;i++)tick();
    assert.ok(!mouth.visible&&float.visible);
    assert.deepEqual(feet,new Vector3(site.x,site.y,site.z));
    let disposed=0;
    for(const item of [line,float.geometry,mouth.children[0].getObjectByName('flanks').material.map]){
      item.addEventListener('dispose',()=>disposed++);
    }
    rig.dispose();
    assert.equal(disposed,3);
    assert.equal(scene.children.length,0);
  }
});

test('all catches and reef observations fit above the controls without an extra viewport',()=>{
  for(const site of fishingSites){
    const {rig,mouth,line,float}=start(site);
    const camera=new PerspectiveCamera(),focus=new Vector3(),point=new Vector3();
    for(const id of [...habitatPools[site.habitat],...(site.habitat==='reef'?['clown']:[])]){
      const survey=id==='clown';
      rig.update({phase:survey?'survey':'caught',elapsed:0,reach:0,load:0},shoal.find(f=>f.id===id),0,true);
      assert.equal(line.visible,!survey);
      assert.ok(!float.visible&&mouth.visible);
      assert.equal(mouth.children.length,1);
      mouth.updateMatrixWorld(true);
      for(const aspect of [.4,.45,.61,.84,.85,1,1.56,2]){
        rig.aim(camera,focus,aspect);
        camera.updateMatrixWorld();
        mouth.traverse(mesh=>{
          if(!mesh.isMesh)return;
          const positions=mesh.geometry.attributes.position;
          for(let i=0;i<positions.count;i++){
            point.fromBufferAttribute(positions,i).applyMatrix4(mesh.matrixWorld).project(camera);
            assert.ok(Math.abs(point.x)<.98&&point.z<1&&point.z>0&&point.y>-.45&&point.y<.8,
              site.id+' '+id+' '+aspect+' clipped at '+point.toArray());
          }
        });
      }
    }
    rig.dispose();
  }
});

test('walking up from either side keeps the float on screen without moving the visitor',()=>{
  const camera=new PerspectiveCamera(),focus=new Vector3(),p=new Vector3();
  for(const site of fishingSites){
    for(const side of [-1,1]){
      const feet=new Vector3(site.x+side*1.36*Math.cos(site.heading),site.y,site.z+side*1.36*Math.sin(site.heading));
      const start=feet.clone(),scene=new Scene();
      const rig=shoreCast(scene,{feet},site);
      rig.update({phase:'waiting',elapsed:0,reach:100,load:0},null,0,true);
      rig.aim(camera,focus,.43);
      camera.updateMatrixWorld();
      const float=scene.getObjectByName('shore-float');
      p.copy(float.position).project(camera);
      assert.ok(Math.abs(p.x)<.9&&Math.abs(p.y)<.66,site.id);
      assert.deepEqual(feet,start);
      rig.dispose();
    }
  }
});
