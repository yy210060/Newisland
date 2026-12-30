import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LinearMipmapLinearFilter, OrthographicCamera, PerspectiveCamera,
  RedFormat, RepeatWrapping
} from 'three';
import {createOcean} from '../src/ocean.js';

test('one repeatable, mipmapped scalar wave field serves both sides of the shore', () => {
  const sea = createOcean();
  const u = sea.mesh.material.uniforms;
  const field = u.waveField.value;
  assert.equal(sea.coastMaterial.uniforms.waveField,u.waveField);
  assert.equal(field.format,RedFormat);
  assert.equal(field.wrapS,RepeatWrapping);
  assert.equal(field.wrapT,RepeatWrapping);
  assert.equal(field.minFilter,LinearMipmapLinearFilter);
  assert.ok(field.generateMipmaps && field.image.data.byteLength <= 16384);
  const data = new Uint8Array(field.image.data), version = field.version;
  assert.deepEqual(data,createOcean().mesh.material.uniforms.waveField.value.image.data);
  assert.ok(new Set(data).size > 230);
  const camera = new OrthographicCamera(-60,60,60,-60,.1,950);
  camera.position.set(0,136,120);
  camera.lookAt(0,0,0);
  camera.updateMatrixWorld();
  for (const [seconds,rain] of [[8,0],[16,4],[0,0],[0,0]]) {
    sea.weather({rain,wind:7+rain,windDirection:72},rain>0);
    sea.frame(seconds,camera,false,null,true);
    assert.equal(sea.mesh.material.defines.MAP_SURFACE,1);
    assert.equal(sea.mesh.material.uniforms.waveField,u.waveField);
    assert.equal(sea.coastMaterial.uniforms.time.value,seconds);
    assert.equal(sea.coastMaterial.uniforms.wind,u.wind);
    assert.equal(sea.coastMaterial.uniforms.fineRipples,u.fineRipples);
    assert.equal(field.version,version);
  }
  assert.deepEqual(field.image.data,data);
});

test('fine ripples follow actual target resolution, restoring full detail for close photos and street views', () => {
  const sea = createOcean();
  const camera = new OrthographicCamera(-70,70,80,-80,.1,950);
  const fine = (eye, height, output = null) => {
    const renderer = {domElement:{height},getRenderTarget:()=>output};
    sea.mesh.onBeforeRender(renderer,null,eye);
    return sea.mesh.material.uniforms.fineRipples.value;
  };
  assert.equal(fine(camera,450),false);
  assert.equal(fine(camera,450,{height:1600}),true);
  assert.equal(fine(camera,1600,{height:450}),false);
  assert.equal(fine(camera,1600),true);
  camera.zoom=4;
  assert.equal(fine(camera,450),true);
  camera.zoom=1;
  assert.equal(fine(camera,450),false);
  assert.equal(fine(new PerspectiveCamera(),450),true);
});
