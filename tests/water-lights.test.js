import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group, Vector3} from 'three';
import {nightBatch} from '../src/night-lighting.js';
import {createOcean} from '../src/ocean.js';
import {skyState} from '../src/sky-clock.js';
import {atmosphere} from '../src/atmosphere.js';

test('Night water follows permanent lamps in world space, shares one atlas, and softens moonlight under cloud',()=>{
  const ocean=createOcean(),scene=new Group(), quay=new Group();
  scene.add(quay);
  quay.userData.area='soochow';
  quay.position.set(-23,0,18);
  const fixture=nightBatch([{x:4,y:2.4,z:2,w:.15,h:.08,d:.15}]);
  fixture.userData.windowPanes=[];
  quay.add(fixture);
  scene.updateMatrixWorld();
  const u=ocean.mesh.material.uniforms;
  function capture(night,cloud,wet=false){
    const weather={cloud,code:wet?61:0};
    const state=skyState(Date.parse('2026-11-25T22:00+08:00'),weather,night);
    const air=atmosphere(state,weather);
    ocean.weather(weather,wet);
    ocean.sky(state,new Vector3(1,1,0),air.horizon,air);
    ocean.mesh.onBeforeRender(null,scene);
    return u.moonlight.value;
  }
  assert.equal(capture(false,10),0);
  assert.equal(u.dockLights.value,null);
  const clear=capture(true,8);
  const atlas=u.dockLights.value, {data,width}=atlas.image;
  const sample=(x,z)=>data[Math.floor((x+144)/.75)+Math.floor((z+240)/.75)*width];
  assert.ok(sample(-19,20)>128);
  assert.equal(sample(4,2),0);
  assert.equal(ocean.coastMaterial.uniforms.dockLights.value,atlas);
  const cloudy=capture(true,95);
  assert.ok(clear>cloudy && cloudy>capture(true,95,true));
  assert.equal(u.dockLights.value,atlas);
  assert.equal(u.moonlight,ocean.coastMaterial.uniforms.moonlight);
});
