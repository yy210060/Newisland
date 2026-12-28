import assert from 'node:assert/strict';
import test from 'node:test';
import {Box3, Matrix4, Vector3} from 'three';
import {westBayHall} from '../src/west-bay-hall.js';
import {bayBounds, deckY, roadY,bayShift} from '../src/west-bay.js';

function eachBox(root,check) {
  root.updateMatrixWorld(true);
  const matrix=new Matrix4();
  root.traverse(mesh=>{
    if (!mesh.isMesh)return;
    const g=mesh.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    if(!mesh.isInstancedMesh) return check(g.boundingBox.clone().applyMatrix4(mesh.matrixWorld),mesh);
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      check(g.boundingBox.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld)),mesh);
    }
  });
}

test('West Bay hall fits on deck with a continuous vehicle and accessible transfer envelope',()=>{
  const {group}=westBayHall();
  const {west,east,north,south}=bayBounds;
  const empty=(x,z,x1,z1,base=deckY,height=1.94)=>
    new Box3(new Vector3(x,base,z),new Vector3(x1,base+height,z1));
  const routes=[
    empty(west-bayShift.x,21,-59,25.2,roadY,2.35),
    empty(west-bayShift.x,24.825,-55.05,26.375),
    empty(-57.775,north-bayShift.z,-56.225,26),
    empty(-56.575,25.5,-55.025,29.5),
    empty(-64.82,25.5,-63.18,south-bayShift.z),
    empty(-62.5,26.4,-60,27.3),
    empty(-68.17,27.71,-66.87,29.32),
  ].map(r=>r.translate(bayShift));
  eachBox(group,(b,mesh)=>{
    assert.ok(b.min.x>=west && b.max.x<=east && b.min.z>=north && b.max.z<=south);
    assert.ok(b.min.y>deckY-.025);
    for(const [i,route] of routes.entries()) assert.ok(!route.intersectsBox(b),
      mesh.name+' overlap '+i+' '+JSON.stringify(b));
  });
});

test('Roof cutaway retains the concourse, clock and schedule backing in daylight and at night',()=>{
  const {group,setOpen,update}=westBayHall();
  const roof=group.getObjectByName('west-bay-roof');
  const room=group.getObjectByName('west-bay-concourse');
  const hands=group.getObjectByName('west-bay-clock-hands');
  const lights=[];
  group.traverse(m=>{if(m.userData.nightLight)lights.push(m);});
  assert.equal(lights.length,2);
  assert.ok(lights.every(m=>!m.visible));
  assert.ok(roof.getObjectByName('west-bay-skylights').material.transparent);
  assert.ok(roof.visible && room.visible);
  const clock=Date.parse('2026-12-28T15:45:00+08:00')/1000;
  update(clock,true,true);
  assert.ok(lights.every(m=>m.visible));
  const at=hands.instanceMatrix.array.slice();
  update(clock+35,true,true);
  assert.deepEqual(hands.instanceMatrix.array,at);
  setOpen(true);
  assert.ok(!roof.visible && room.visible && room.getObjectByName(hands.name)===hands);
  update(clock+60,false,false);
  assert.notDeepEqual(hands.instanceMatrix.array,at);
  assert.ok(lights.every(m=>!m.visible));
  setOpen(false);
  assert.ok(roof.visible);
});

test('West Bay glazing, bent ribs, furniture and lamps remain finite and batched',()=>{
  const {group}=westBayHall();
  let draws=0,triangles=0;
  group.traverse(m=>{
    if(!m.isMesh)return;
    draws++;
    triangles+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3*(m.count??1);
    assert.ok(m.geometry.attributes.position.array.every(Number.isFinite));
    assert.ok(m.geometry.attributes.normal.array.every(Number.isFinite));
    assert.ok(m.material.color.toArray().every(Number.isFinite));
    if(m.isInstancedMesh) {
      assert.ok(m.instanceMatrix.array.every(Number.isFinite));
      assert.ok(m.instanceColor.array.every(Number.isFinite));
    }
  });
  assert.ok(draws<=26 && triangles<45000);
});
