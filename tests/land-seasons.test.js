import test from 'node:test';
import assert from 'node:assert/strict';
import { taiwanSeason, landSeason, updateLandSeason } from '../src/land-seasons.js';
import { treeMeshes } from '../src/land-trees.js';
import { ranges } from '../src/islands.js';
import { makeTerrain, terrainSampler } from '../src/terrain.js';
import { createBreeze } from '../src/breeze.js';
import { alpineGrowth } from '../src/alpine-landscape.js';
import { forestAlignment } from '../src/forest-alignment.js';
import { buildMountainScenery } from '../src/mountain-scenery.js';

function compile(material){
  const shader={ vertexShader:'',fragmentShader:'',uniforms:{} };
  material.onBeforeCompile(shader);
  return shader.uniforms;
}

test('Taiwan seasons roll over at local midnight and update existing terrain and crowns together',()=>{
  const breeze=createBreeze(), foliage=compile(breeze.material);
  assert.equal(foliage.landSeason,landSeason);
  for(const island of ranges){
    const mesh=makeTerrain(island).children[0];
    const slope=compile(mesh.material[0]);
    assert.equal(slope.landSeason,foliage.landSeason);
    assert.equal(slope.snowLine.value<island.height+island.peak,island.profile==='hehuan');
  }
  const sequence=['spring','summer','autumn','winter'];
  try {
    for(const [i,month] of [3,6,9,12].entries()){
      const start=Date.UTC(2028,month-1,1,-8);
      assert.equal(taiwanSeason(new Date(start-1)),sequence[(i+3)%4]);
      assert.equal(taiwanSeason(new Date(start)),sequence[i]);
      updateLandSeason(start);
      assert.deepEqual([...foliage.landSeason.value],sequence.map((_,j)=>Number(i===j)));
    }
  }finally{updateLandSeason();}
  breeze.update(41,{wind:17},false);
  assert.ok(foliage.breezeVector.value.length()>1);
  breeze.update(42,{wind:17},true);
  assert.equal(foliage.breezeVector.value.length(),0);
  assert.equal(foliage.breezeTime.value,0);
});

test('tree forms retain normal and exposure data in a bounded indexed mesh',()=>{
  for(const [key,mesh] of Object.entries(treeMeshes)){
    const {uv,position,normal}=mesh.attributes;
    assert.equal(position.count,normal.count);
    assert.equal(uv.count,position.count);
    assert.ok(mesh.index.count<=200*3);
    assert.ok(normal.array.every(Number.isFinite));
    for(let i=0;i<position.count;i++){
      assert.equal(uv.getX(i),({crown:2,pine:3,bamboo:4})[key]??0);
      if(uv.getX(i))assert.ok(uv.getY(i)>0);
    }
  }
});

test('cedar belts and arrow bamboo stay rooted and outside rail and walking reservations',()=>{
  const route=forestAlignment.getSpacedPoints(400);
  for(const island of ranges.filter(r=>['hehuan','tashan'].includes(r.profile))){
    const at=terrainSampler(island), parts=[];
    const {clearings}=buildMountainScenery({part(){},lamp(){}},island,()=>{});
    alpineGrowth({part:(...args)=>parts.push(args)},island,clearings,at);
    const trees=parts.filter(([shape])=>shape===(island.profile==='tashan'?'cedarBase':'bamboo'));
    assert.ok(trees.length>=90);
    let trackside=0;
    for(const [shape,x,y,z,w,h] of trees){
      assert.ok(y-h/2<at(x,z));
      assert.ok(clearings.every(({local,size})=>Math.abs(x-local[0])>=size[0]/2+.5*w||
        Math.abs(z-local[1])>=size[1]/2+.5*w));
      if(shape==='cedarBase'){
        assert.equal(y,at(x,z));
        const gap=Math.min(...route.map(p=>Math.hypot(x-p.x,z-p.z)-.56*w));
        assert.ok(gap>=1.04);
        if(gap<4)trackside++;
      }
    }
    if(island.profile==='tashan')assert.ok(trackside>45);
  }
});
