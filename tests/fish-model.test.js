import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3} from 'three';
import {species} from '../src/fish-species.js';
import {createFishModel} from '../src/fish-model.js';

const ids=species.map(s=>s.id);
function dispose(group){
  group.traverse(child=>{
    child.geometry?.dispose();
    child.material?.dispose();
  });
}

test('guide specimens fit the turntable, have different silhouettes and carry their own markings',()=>{
  const silhouettes=new Set(),textures=new Set();
  for(const id of ids){
    const fish=createFishModel(id);
    assert.ok(fish.isGroup,id);
    const box=new Box3().setFromObject(fish);
    const {x,y,z}=box.getSize(new Vector3());
    assert.ok(x>2.7 && x<2.9 && y<1.85 && y>.8 && z>.35 && z<1,id);
    assert.ok(Math.abs(box.getCenter(new Vector3()).x)<.05,id);
    silhouettes.add([x,y,z].map(n=>n.toFixed(2)).join('/'));
    let triangles=0;
    for(const mesh of fish.children){
      assert.ok(mesh.isMesh);
      const geometry=mesh.geometry;
      triangles+=geometry.index.count/3;
      for(const {array} of Object.values(geometry.attributes))assert.ok(array.every(Number.isFinite),id);
      assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count),id);
    }
    assert.ok(fish.children.length<=2 && triangles<18000,id);
    const texture=fish.getObjectByName('flanks').material.map;
    assert.ok(texture.isDataTexture);
    textures.add(texture.image.data.filter((_,i)=>i%503===0).join());
    dispose(fish);
  }
  assert.equal(silhouettes.size,ids.length);
  assert.equal(textures.size,ids.length);
});

test('the specimen owns its generated texture and is safe to unload independently',()=>{
  const a=createFishModel('clown'),b=createFishModel('clown');
  const released=[];
  for(const fish of [a,b]){
    fish.getObjectByName('flanks').material.map.addEventListener('dispose',()=>released.push(fish));
  }
  dispose(a);
  assert.deepEqual(released,[a]);
  dispose(b);
  assert.deepEqual(released,[a,b]);
  for(const id of ['constructor','__proto__','unknown'])assert.throws(()=>createFishModel(id),RangeError);
});

test('the Formosan salmon has nine distinct parr marks along the side',()=>{
  const fish=createFishModel('salmon');
  const {width,height,data}=fish.getObjectByName('flanks').material.map.image;
  let marks=0,inMark=false;
  // Sample the lateral line behind the gills, ignoring the spotted back.
  for(let i=Math.floor(width/4);i<width;i++){
    const p=4*(Math.floor(height/2)*width+i);
    const dark=data[p]+data[p+1]+data[p+2]<3*130;
    if(dark&&!inMark)marks++;
    inMark=dark;
  }
  assert.equal(marks,9);
  dispose(fish);
});
