import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group, LinearFilter, RedFormat, ShaderLib} from 'three';
import {roomShade} from '../src/room-shade.js';

test('R8 room shadows preserve size, opacity, orientation and linear filtering without RGB data',()=>{
  const shade=roomShade(3.08,1.7,[[-.72,.36,.54,.52,0],[.68,-.36,.52,.47,.2]]);
  const {map}=shade.material,{data,width,height}=map.image;
  assert.equal(map.format,RedFormat);
  assert.equal(map.magFilter,LinearFilter);
  assert.equal(map.minFilter,LinearFilter);
  assert.equal(width,Math.ceil(3.08*32));
  assert.equal(height,Math.ceil(1.7*32));
  assert.equal(data.byteLength,width*height);
  const at=(x,z)=>data[Math.floor((.5-z/1.7)*height)*width+Math.floor((.5+x/3.08)*width)];
  assert.equal(at(-.72,.36),94);
  assert.equal(at(.68,-.36),47);
  assert.equal(at(-.72,-.36),0);
  assert.equal(at(0,0),0);
  const shader={fragmentShader:ShaderLib.basic.fragmentShader};
  shade.material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader,/texture2D\(map, vMapUv\)\.r/);
  assert.doesNotMatch(shader.fragmentShader,/#include <map_fragment>/);
});

test('repeated indoor visits release only the departing contact layer',()=>{
  const open=()=>roomShade(4,3,[[0,.2,1,.9,0]]);
  const scene=new Group(),classroom=open();
  scene.add(classroom);
  const resources=o=>[o.geometry,o.material,o.material.map];
  for(const resource of resources(classroom))resource.addEventListener('dispose',()=>assert.fail('standing classroom released'));
  for(let i=0;i<20;i++){
    const room=open(),seen=[];
    scene.add(room);
    for(const r of resources(room))r.addEventListener('dispose',()=>seen.push(r));
    room.removeFromParent();
    room.removeFromParent();
    assert.equal(seen.length,3);
    assert.equal(new Set(seen).size,3);
    assert.deepEqual(scene.children,[classroom]);
  }
});
