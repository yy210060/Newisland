import test from 'node:test';
import assert from 'node:assert/strict';
import {Group, MeshStandardMaterial, PointLight, ShaderChunk, ShaderLib, Vector3} from 'three';
import {markNightLight, setNightLights} from '../src/night-lighting.js';
import {makeStreetLights} from '../src/street-lights.js';
import {reserveNightLamps, skipDarkLamps} from '../src/stable-lights.js';

test('photo time keeps both permanent fixtures and the street shader layout stable',()=>{
  const landmarks=new Group();
  const summit=markNightLight(new PointLight('#ffd9a2',16,9));
  const shop=markNightLight(new PointLight('#ffce94',8,4.4));
  landmarks.add(summit,shop);
  reserveNightLamps(landmarks);
  reserveNightLamps(landmarks);
  const room=markNightLight(new PointLight('#ffce94',12,8));
  const target=new Vector3(),clock=Date.parse('2026-12-28T20:00:00+08:00');
  const street=makeStreetLights([],[],landmarks,null,{steady:true});
  const reference=makeStreetLights([],[],landmarks);
  const scene=new Group().add(street.group,landmarks);
  const active=group=>group.children.filter(o=>o.isLight && o.visible && o.intensity)
    .map(o=>[o.type,o.intensity,o.distance,...o.color,...o.position]);
  for(const mobile of [true,false])for(const close of [false,true]){
    for(const night of [false,true,false,true]){
      setNightLights(scene,night);
      setNightLights(room,night);
      assert.equal(room.visible,night);
      assert.equal(room.intensity,12);
      for(const rig of [street,reference]){
        rig.signs(target,+night,clock,close);
        rig.focus(target,night,close,mobile);
      }
      const lights=[];
      scene.traverseVisible(o=>{if(o.isLight)lights.push(o.type);});
      assert.equal(lights.filter(t=>t==='PointLight').length,close?5:2);
      assert.equal(lights.filter(t=>t==='SpotLight').length,close?1:0);
      assert.deepEqual([summit.intensity,shop.intensity],night?[16,8]:[0,0]);
      assert.deepEqual(active(street.group),active(reference.group));
    }
  }
});

test('dark and out-of-range lights bypass local BRDFs without touching the shared Three shaders',()=>{
  const source=ShaderChunk.lights_fragment_begin;
  const material=new MeshStandardMaterial();
  material.customProgramCacheKey=()=> 'district';
  material.onBeforeCompile=shader=>{shader.uniforms.window={value:1};};
  skipDarkLamps(material);
  skipDarkLamps(material);
  const shader={fragmentShader:ShaderLib.standard.fragmentShader,uniforms:{}};
  material.onBeforeCompile(shader);
  assert.equal(material.customProgramCacheKey(),'district');
  assert.equal(shader.uniforms.window.value,1);
  for (const light of ['pointLight','spotLight']){
    assert.ok(shader.fragmentShader.includes('notEqual('+light+'.color,vec3(0.))'));
    assert.ok(shader.fragmentShader.includes(light+'.distance <= 0.'));
    assert.ok(shader.fragmentShader.includes('distance('+light+'.position,geometryPosition) < '+light+'.distance'));
  }
  assert.equal(ShaderChunk.lights_fragment_begin,source);
});
