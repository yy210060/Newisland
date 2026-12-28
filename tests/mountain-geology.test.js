import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { ranges } from '../src/islands.js';
import { makeTerrain, terrainSampler } from '../src/terrain.js';
import { alpineGrowth } from '../src/alpine-landscape.js';
import { buildMountainScenery } from '../src/mountain-scenery.js';

test('mountain shelf normals point toward the sky from the submerged edge to the summit side', () => {
  const dips=new Set(), n=new Vector3();
  for(const island of ranges){
    const mesh=makeTerrain(island).children[0];
    const {normal}=mesh.geometry.attributes;
    for(let i=0;i<384;i++){
      n.fromBufferAttribute(normal,i);
      assert.ok(n.y>.5&&Math.abs(n.length()-1)<1e-5);
    }
    const shader={vertexShader:'',fragmentShader:'',uniforms:{}};
    mesh.material[1].onBeforeCompile(shader);
    dips.add(shader.uniforms.bedding.value.toArray().join(','));
  }
  assert.equal(dips.size,4);
});

test('coastal outcrops have support and remain clear of the scenic walks and rail bed',()=>{
  for(const island of ranges){
    const at=terrainSampler(island), rocks=[];
    const {clearings}=buildMountainScenery({part(){},lamp(){}},island,()=>{});
    alpineGrowth({part:(shape,...args)=>{if(shape==='ridgeStone')rocks.push(args);}},island,clearings,at);
    assert.ok(rocks.length>20);
    for(const [x,y,z,w,h] of rocks){
      const floor=y-h/2;
      assert.ok(floor<=at(x,z)||rocks.some(([a,b,c,width,height])=>
        b<y&&Math.hypot(x-a,z-c)<.31*width&&b+height*.31>=floor));
      assert.ok(clearings.every(({local,size})=>
        Math.abs(x-local[0])>=size[0]/2+w/2 || Math.abs(z-local[1])>=size[1]/2+w/2));
    }
  }
});
