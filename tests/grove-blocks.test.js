import {test} from 'node:test';
import assert from 'node:assert/strict';
import {
  Color,DoubleSide,FrontSide,Group,InstancedMesh,Matrix4,ShaderLib,Sphere,Vector3
} from 'three';
import {createBreeze} from '../src/breeze.js';
import {clearSight} from '../src/clear-sight.js';
import {packGroves} from '../src/grove-blocks.js';
import {treeMeshes} from '../src/land-trees.js';
import {compactBlocks} from '../src/overview-visibility.js';
import {overviewBlocks} from '../src/overview-blocks.js';

function plant(shape,material,x,count=2){
  const mesh=new InstancedMesh(shape,material,count);
  mesh.userData.districtBatch=.55;
  mesh.position.set(x,.75,-7);
  mesh.receiveShadow=mesh.castShadow=true;
  for(let i=0;i<count;i++){
    mesh.setMatrixAt(i,new Matrix4().makeRotationY(i*.27).scale(new Vector3(1,2,.8))
      .setPosition(x*.23,i*.19,-1));
    mesh.setColorAt(i,new Color(.14,.47+.02*i,.15));
  }
  mesh.updateMatrixWorld();
  mesh.computeBoundingSphere();
  return mesh;
}

function shader(material){
  const {vertexShader,fragmentShader}=ShaderLib.standard;
  const result={vertexShader,fragmentShader,uniforms:{}};
  material.onBeforeCompile(result);
  return result;
}

test('groves retain planting coordinates, colour, wind and seasonal exposure through clipping and recovery',()=>{
  const breeze=createBreeze(),root=new Group();
  const trees=[plant(treeMeshes.crown,breeze.material,-24),plant(treeMeshes.crown,breeze.material,45)];
  const far=plant(treeMeshes.crown,breeze.material,130);
  const cloth=plant(treeMeshes.crown,breeze.fabric,1);
  root.add(...trees,far,cloth);
  clearSight(root);
  const {blocks,sources}=overviewBlocks(root,undefined,true);
  assert.equal(blocks.children.length,1);
  assert.ok(!sources.has(far)&&!sources.has(cloth));
  const grove=blocks.children[0];
  assert.ok(grove.userData.grove&&!grove.userData.districtBatch);
  assert.equal(grove.count,4);
  const offset=grove.geometry.getAttribute('groveOffset');
  for(const [key,attr] of Object.entries(treeMeshes.crown.attributes))assert.equal(grove.geometry.attributes[key],attr);
  assert.equal(grove.geometry.index,treeMeshes.crown.index);
  for(const [j,tree] of trees.entries()){
    assert.ok(sources.has(tree));
    const area=new Sphere().copy(tree.boundingSphere).applyMatrix4(tree.matrixWorld);
    assert.ok(grove.boundingSphere.distanceToPoint(area.center)+area.radius<=-.55);
    for(let k=0;k<2;k++){
      const i=j*2+k;
      assert.deepEqual(new Vector3().fromBufferAttribute(offset,i),tree.position);
      assert.deepEqual(grove.instanceMatrix.array.slice(i*16,i*16+16),tree.instanceMatrix.array.slice(k*16,k*16+16));
      assert.deepEqual(grove.instanceColor.array.slice(i*3,i*3+3),tree.instanceColor.array.slice(k*3,k*3+3));
    }
  }
  const full=offset.array.slice();
  const undo=compactBlocks(new Map([[grove,Uint8Array.of(1,1,0,0)]]));
  assert.equal(grove.count,2);
  assert.equal(offset.getX(0),45);
  undo();
  assert.deepEqual(offset.array,full);
  const original=shader(breeze.material),copy=shader(grove.material);
  for(const key of ['sight','breezeVector','breezeTime','gustFront','landSeason']){
    assert.ok(original.uniforms[key]);
    assert.equal(copy.uniforms[key],original.uniforms[key]);
  }
  assert.match(copy.vertexShader,/species=fract\(dot\(instanceMatrix\[3\]\.xz/);
  assert.match(copy.vertexShader,/site = .*instanceMatrix\[3\]\.xyz \+ groveOffset/);
  assert.match(copy.vertexShader,/mvPosition\.xyz \+= groveOffset;\s*mvPosition = modelViewMatrix/);
  assert.match(copy.vertexShader,/worldPosition\.xyz \+= groveOffset/);
  assert.doesNotMatch(original.vertexShader,/groveOffset/);
});

test('a standalone bamboo belt draws each fold once, retaining both faces and the original lighting',()=>{
  const breeze=createBreeze(),shape=treeMeshes.bamboo,blocks=new Group(),sources=new WeakSet();
  const field=plant(shape,breeze.material,126,270);
  const cloth=plant(shape,breeze.fabric,122);
  const index=shape.index.array.slice();
  packGroves([field,cloth],blocks,sources);
  assert.equal(blocks.children.length,1);
  assert.ok(sources.has(field)&&!sources.has(cloth));
  const bamboo=blocks.children[0],kept=bamboo.geometry.index.array;
  assert.equal(bamboo.count*kept.length/3,10800);
  assert.deepEqual(kept,index.slice(0,index.length/2));
  assert.deepEqual(kept,index.slice(index.length/2).reverse());
  assert.deepEqual(shape.index.array,index);
  assert.equal(bamboo.material.side,DoubleSide);
  assert.equal(field.material.side,FrontSide);
  assert.equal(bamboo.geometry.attributes.normal,shape.attributes.normal);
  const {fragmentShader}=shader(bamboo.material);
  assert.match(fragmentShader,/normal = normalize\( vNormal \)/);
  assert.doesNotMatch(fragmentShader,/normal \*= faceDirection/);
});
