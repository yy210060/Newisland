import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Vector3,OrthographicCamera,PerspectiveCamera} from 'three';
import {photoLens} from '../src/photo-lens.js';

function fixture(){
  const base={},calls=[];
  const renderer={
    target:base,extensions:{has:()=>true},
    getDrawingBufferSize:v=>v.set(960,540),getPixelRatio:()=>1.5,
    getRenderTarget(){return this.target;},
    setRenderTarget(v){this.target=v;},
    render(object){calls.push({object,target:this.target});}
  };
  return {renderer,base,calls,lens:photoLens(renderer)};
}

test('Photo focus follows the projected point across both lenses and reuses one city render',()=>{
  const {renderer,base,calls,lens}=fixture();
  const scene=new Scene();
  const point=new Vector3(13,4,-24);
  for(const camera of [new OrthographicCamera(-30,30,15,-15,.1,900), new PerspectiveCamera(45,16/9,.1,900)]){
    camera.position.set(3,0,26);
    for(const strength of [1,2,3,4,5,6,7]){
      calls.length=0;
      lens.render(scene,camera,point,strength);
      assert.equal(calls.length,2);
      assert.equal(calls[0].object,scene);
      assert.equal(calls[1].target,base);
      const u=calls[1].object.material.uniforms;
      assert.equal(u.depthMap.value,calls[0].target.depthTexture);
      assert.equal(u.focus.value,50);
      assert.equal(u.focusY.value,.5+.5*point.clone().project(camera).y);
      assert.equal(u.perspective.value,camera instanceof PerspectiveCamera);
      assert.equal(u.tilt.value,strength===7);
      assert.equal(u.amount.value,1.5*strength);
      assert.equal(renderer.target,base);
    }
  }
  const pass=calls[1].object,objects=[calls[0].target,pass.material,pass.geometry];
  let freed=0;
  for(const obj of objects)obj.addEventListener('dispose',()=>freed++);
  lens.dispose();
  assert.equal(freed,objects.length);
});

test('Failed photo restores the previous drawing target',()=>{
  const {renderer,base,lens}=fixture();
  renderer.render=()=>{throw Error('draw failed');};
  assert.throws(()=>lens.render(new Scene(),new PerspectiveCamera(),new Vector3(0,0,-7),5),/draw failed/);
  assert.equal(renderer.target,base);
  lens.dispose();
});
