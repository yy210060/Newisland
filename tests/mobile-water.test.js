import test from 'node:test';
import assert from 'node:assert/strict';
import {OrthographicCamera,PerspectiveCamera,Vector3} from 'three';
import {createOcean,seaLevel} from '../src/ocean.js';
import {shower} from '../src/shower.js';
import {createWeather} from '../src/weather-effects.js';

test('parallel depth matches the ray solution throughout the map, unsafe views retain the horizon shader',()=>{
  const ocean=createOcean(), normal=ocean.mesh.material;
  const camera=new OrthographicCamera(-55,55,80,-80,.1,950);
  const frame=(eye,mobile=true)=>{
    eye.lookAt(0,0,0);
    eye.updateMatrixWorld();
    ocean.frame(1,eye,true,null,mobile);
    return ocean.mesh.material;
  };
  for(const yaw of [0,.8,2.7,4.3])for(const height of [110,145,260]){
    camera.position.set(150*Math.sin(yaw),height,150*Math.cos(yaw));
    const map=frame(camera);
    assert.equal(map.defines.MAP_SURFACE,1);
    assert.equal(map.uniforms,normal.uniforms);
    const depth=(x,y)=>{
      const a=new Vector3(x,y,-1).unproject(camera),b=new Vector3(x,y,1).unproject(camera);
      return (seaLevel-a.y)/(b.y-a.y);
    };
    const center=depth(0,0);
    for(let i=-5;i<=5;i++)for(let j=-5;j<=5;j++){
      const interpolated=center+(depth(1,0)-center)*i/5+(depth(0,1)-center)*j/5;
      assert.ok(Math.abs(depth(i/5,j/5)-interpolated)<1e-10 && interpolated>0 && interpolated<1);
    }
    assert.equal(frame(camera,false),normal);
  }
  camera.position.set(0,6,150);
  assert.equal(frame(camera),normal);
  camera.position.set(0,150,150);
  camera.far=201;
  camera.updateProjectionMatrix();
  assert.equal(frame(camera),normal);
  assert.equal(frame(new PerspectiveCamera()),normal);
});
test('fewer rain streaks preserve total brightness and restore the original density',()=>{
  const rain=shower(Math.random),focus=new Vector3();
  rain.configure({code:61,rain:9});
  const frame=low=>{
    rain.frame(3,focus,1,false,low);
    const {geometry,material}=rain.mesh;
    return {count:geometry.drawRange.count,energy:geometry.drawRange.count*material.opacity};
  };
  const a=frame(false),b=frame(true);
  assert.ok(b.count<a.count&&Math.abs(a.energy-b.energy)<.01);
  assert.deepEqual(frame(false),a);
});
test('clouds hidden at street level resume at the same world coordinates',()=>{
  const a=createWeather(),b=createWeather();
  b.precipitation(0,new Vector3(),4,false);
  for(const t of [1,2,30,100]){a.update(t);b.update(t);}
  const visible=w=>w.group.children.filter(c=>c.visible).map(c=>c.position.toArray());
  assert.deepEqual(visible(b),visible(a));
  b.precipitation(100,new Vector3(),1,false);
  assert.deepEqual(visible(b),visible(a));
});

test('only a fully covered, unclamped, coarse view skips filtered highlights and the sky dome',()=>{
  const sea=createOcean(), eye=new OrthographicCamera(-160,160,160,-160,.1,950);
  const render=(width,height,enabled=true)=>{
    eye.lookAt(0,0,0);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    const covered=sea.frame(5,eye,false,null,enabled);
    sea.mesh.onBeforeRender({domElement:{width:600,height:600},getRenderTarget:()=>({width,height})},null,eye);
    return [covered,sea.mesh.material.uniforms.distantWater.value];
  };
  eye.position.set(0,300,160);
  assert.deepEqual(render(600,600),[true,true]);
  assert.deepEqual(render(1600,600),[true,false]);
  assert.deepEqual(render(600,1600),[true,false]);
  eye.zoom=3;
  assert.deepEqual(render(600,600),[true,false]);
  eye.zoom=1;
  eye.far=1500;
  assert.deepEqual(render(600,600),[true,false]);
  eye.far=950;
  assert.deepEqual(render(600,600,false),[false,false]);
  sea.mesh.visible=false;
  assert.equal(render(600,600)[0],false);
  sea.mesh.visible=true;
  eye.position.set(0,10,160);
  assert.deepEqual(render(600,600),[false,false]);
  assert.equal(sea.coastMaterial.uniforms.distantWater,undefined);
});

test('a desktop overview skips filtered light while keeping its original shoreline depth',()=>{
  const sea=createOcean(), original=sea.mesh.material;
  const camera=new OrthographicCamera(-160,160,160,-160,.1,950);
  camera.position.set(0,300,160);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  const render=overview=>{
    const covered=sea.frame(12,camera,false,null,false,overview);
    sea.mesh.onBeforeRender({domElement:{width:600,height:600}},null,camera);
    assert.equal(sea.mesh.material,original);
    assert.equal(sea.mesh.renderOrder,-9);
    assert.equal(original.uniforms.distantWater.value,overview);
    assert.equal(covered,overview);
  };
  render(true);
  render(false);
});
