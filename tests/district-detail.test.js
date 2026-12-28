import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeLandmarks,districtDetail} from '../src/models.js';
import {InstancedMesh,SphereGeometry,MeshBasicMaterial} from 'three';

test('distant street profiles reduce triangle count and restore all original geometry without moving an instance',()=>{
  const city=makeLandmarks(()=>{});
  const separate=new SphereGeometry(1,12,8);
  city.add(new InstancedMesh(separate,new MeshBasicMaterial(),2));
  const apply=districtDetail(city);
  const batches=[];
  city.traverse(mesh=>{if(mesh.isInstancedMesh)batches.push(mesh);});
  const originals=batches.map(m=>m.geometry);
  const triangles=()=>batches.reduce((n,m)=>n+(m.geometry.index??m.geometry.attributes.position).count*m.count/3,0);
  const full=triangles();
  apply(1);
  const far=triangles();
  assert.ok(far<full*.85);
  assert.equal(batches.at(-1).geometry,separate);
  apply(1.41);assert.equal(triangles(),far);
  apply(2);assert.equal(triangles(),full);
  apply(1.4);assert.equal(triangles(),full);
  apply(.6,true);
  for(const [index,m] of batches.entries())assert.equal(m.geometry,originals[index]);
  console.log('Procedural district triangles',full,far);
});
