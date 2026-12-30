import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOcean,seaLevel} from '../src/ocean.js';
import {memorialIsland,mainMapIslands} from '../src/islands.js';
import {observatory} from '../src/observatory-site.js';
import {addShallows} from '../src/terrain.js';
import {Group} from 'three';

test('one reusable inshore highlight follows the site but never a memorial',()=>{
  const ocean=createOcean(), {coastMaterial}=ocean;
  const marker=coastMaterial.uniforms.selectedShore.value;
  for(const island of [...mainMapIslands,observatory]){
    ocean.selectCoast(island,.55);
    if(island===memorialIsland)assert.equal(marker.y,0);
    else assert.deepEqual(marker.toArray(),[island.x,.55,island.z]);
  }
  ocean.selectCoast(null,1);
  assert.equal(marker.y,0);
  assert.equal(ocean.mesh.material.uniforms.selectedShore,undefined);
});
test('the observatory light follows the circular breakwater without blocking globe picks',()=>{
  const root=new Group(), ocean=createOcean();
  addShallows(root,observatory,ocean.coastMaterial,seaLevel);
  const mesh=root.children[0];
  assert.equal(mesh.raycast(),undefined);
  const {position,uv}=mesh.geometry.attributes;
  for(let i=0;i<position.count;i++)if(!uv.getX(i)){
    assert.ok(Math.abs(Math.hypot(position.getX(i),position.getZ(i))-11.55)<.001);
  }
});
