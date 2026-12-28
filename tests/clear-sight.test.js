import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Mesh,MeshStandardMaterial,OrthographicCamera,Vector3} from 'three';
import {clearSight,turnRoom} from '../src/clear-sight.js';

test('follow opens a local window in front of the subject without replacing the wind shader',()=>{
  const g=new Group(),m=new MeshStandardMaterial();
  let n=0;
  m.onBeforeCompile=()=>n++;
  g.add(new Mesh(undefined,m),new Mesh(undefined,m));
  const update=clearSight(g),shader={uniforms:{},fragmentShader:'#include <opaque_fragment>'};
  m.onBeforeCompile(shader);
  assert.equal(n,1);
  const camera=new OrthographicCamera(-10,10,5,-5,.1,100);
  camera.position.z=10;
  const aperture=update(new Vector3(1,-.55,0),camera,{width:1000,height:500});
  assert.equal(aperture.x,550);
  assert.equal(aperture.y,250);
  assert.ok(aperture.w>70&&aperture.w<100);
  assert.equal(shader.uniforms.sight.value,aperture);
  assert.match(shader.fragmentShader,/gl_FragCoord.z < sight.z/);
  assert.ok(aperture.z<.1&&aperture.z>.09);
  update(null);
  assert.equal(aperture.w,0);
});
test('edge-on walls retain their previous state across small camera movements',()=>{
  const wall={x:1,z:0,group:new Group()};
  for(const [angle,visible] of [[1,false],[-.01,false],[-1,true],[.02,true]]){
    turnRoom([wall],angle,1);
    assert.equal(wall.group.visible,visible);
  }
});
