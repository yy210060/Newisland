import test from 'node:test';
import assert from 'node:assert/strict';
import {ShaderLib} from 'three';
import {createBreeze} from '../src/breeze.js';
import {landSeason,updateLandSeason} from '../src/land-seasons.js';

function compile(material){
  const shader={uniforms:{},vertexShader:ShaderLib.standard.vertexShader};
  material.onBeforeCompile(shader);
  return shader;
}

test('exposed tips ripple along the gust without a second geometry or wave pass',()=>{
  const breeze=createBreeze(),leaves=compile(breeze.material),cloth=compile(breeze.fabric);
  assert.equal(leaves.uniforms.gustFront,cloth.uniforms.gustFront);
  assert.equal(leaves.uniforms.landSeason,landSeason);
  const src=leaves.vertexShader;
  assert.match(src,/smoothstep\(-\.31,\.5,position.y\)/);
  assert.match(src,/dot\(branch,gustFront.xy\)/);
  assert.match(src,/uv.y,step\(1.5,uv.x\)/);
  assert.equal(src.match(/\bsin\(/g).length,3);
  assert.doesNotMatch(cloth.vertexShader,/landSeason|crosswind/);
  const version=breeze.material.version,program=breeze.material.customProgramCacheKey();
  try{
    for(const [index,season] of ['spring','summer','autumn','winter'].entries()){
      updateLandSeason(0,season);
      breeze.update(20,{wind:11,windDirection:180},false);
      assert.equal(leaves.uniforms.landSeason.value[index],1);
      assert.equal(breeze.material.version,version);
      assert.equal(breeze.material.customProgramCacheKey(),program);
    }
  }finally{updateLandSeason();}
});
