import {test} from 'node:test';
import assert from 'node:assert/strict';
import {BoxGeometry,Color,DoubleSide,InstancedBufferAttribute,InstancedMesh,Matrix4,Mesh,MeshStandardMaterial,SphereGeometry,Vector3} from 'three';
import {prepareOrientation} from '../src/block-orientation.js';

function run(meshes){
  const job=prepareOrientation(meshes);
  let slices=0;
  for(;;){
    const step=job.next();
    if(step.done)return {apply:step.value,slices};
    slices++;
  }
}

test('preparation yields without affecting the scene and the facade stream survives repeated views',()=>{
  const g=new BoxGeometry(),mesh=new InstancedMesh(g,new MeshStandardMaterial(),500);
  g.setAttribute('facadeLayer',new InstancedBufferAttribute(new Uint8Array(500).fill(2),1));
  for(let i=0;i<mesh.count;i++){
    mesh.setMatrixAt(i,new Matrix4().makeScale(1,2,.3).setPosition(i,0,0));
    mesh.setColorAt(i,new Color(.6,.7,.8));
  }
  const sources=[mesh.instanceMatrix,mesh.instanceColor,g.getAttribute('facadeLayer'),g.index];
  const bytes=sources.map(stream=>stream.array.slice());
  const {apply,slices}=run([mesh]);
  assert.ok(slices>=2);
  assert.equal(mesh.geometry,g);
  let view;
  for(const sign of [1,-1,1]){
    const restore=apply(new Vector3(sign,1,1).normalize());
    assert.notEqual(mesh.geometry,g);
    view??=mesh.geometry;
    assert.equal(mesh.geometry,view);
    assert.equal(view.drawRange.count,18);
    assert.equal(view.index.array[0],sign===1?0:4);
    for(const [name,attr] of Object.entries(g.attributes))assert.equal(view.attributes[name],attr);
    restore();
    assert.equal(mesh.geometry,g);
    assert.equal(mesh.count,500);
    assert.deepEqual(sources.map(s=>s.array),bytes);
  }
});

test('a retained face may be visible in just one instance and grazing faces are kept',()=>{
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),18);
  mesh.setMatrixAt(17,new Matrix4().makeRotationY(Math.PI));
  const {apply}=run([mesh]);
  const restore=apply(new Vector3(.02,1,0).normalize());
  // A nearly vertical view can reject the bottom, but no side.
  assert.equal(mesh.geometry.drawRange.count,30);
  restore();
  const undo=apply(new Vector3(1,1,1).normalize());
  assert.equal(mesh.geometry.drawRange.count,30);
  undo();
});

test('a full orbit preserves every front face of indexed instances and unindexed static geometry',()=>{
  const shape=new SphereGeometry(1,16,9);
  const m=new InstancedMesh(shape,new MeshStandardMaterial(),3);
  m.setMatrixAt(1,new Matrix4().makeRotationZ(.47).scale(new Vector3(.45,1.7,.7)));
  m.setMatrixAt(2,new Matrix4().makeRotationY(-.53).scale(new Vector3(.85,1.1,.9)));
  const flat=shape.toNonIndexed(),terrace=new Mesh(flat,m.material);
  terrace.rotation.set(-.17,.21,.32);
  terrace.scale.set(.75,1.2,3);
  terrace.updateMatrixWorld(true);
  const {apply}=run([m,terrace]);
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),world=new Matrix4();
  for(let step=0;step<12;step++){
    const angle=step*Math.PI/6;
    const eye=new Vector3(Math.cos(angle),.7,Math.sin(angle)).normalize();
    const restore=apply(eye);
    for(const [mesh,original] of [[m,shape],[terrace,flat]]){
      const g=mesh.geometry,p=g.attributes.position;
      const length=original.index?.count??p.count;
      const index=original.index?.array??Uint32Array.from({length},(_,i)=>i);
      assert.ok(g.drawRange.count<length);
      const kept=new Set();
      for(let i=0;i<g.drawRange.count;i+=3)kept.add(g.index.array.slice(i,i+3).join('/'));
      for(let k=0;k<(mesh.count??1);k++){
        if(mesh.isInstancedMesh){mesh.getMatrixAt(k,world);world.premultiply(mesh.matrixWorld);}
        else world.copy(mesh.matrixWorld);
        for(let i=0;i<length;i+=3){
          a.fromBufferAttribute(p,index[i]).applyMatrix4(world);
          b.fromBufferAttribute(p,index[i+1]).applyMatrix4(world);
          c.fromBufferAttribute(p,index[i+2]).applyMatrix4(world);
          if(b.sub(a).cross(c.sub(a)).normalize().dot(eye)>=-.04)
            assert.ok(kept.has(index.slice(i,i+3).join('/')));
        }
      }
    }
    restore();
    assert.equal(m.geometry,shape);
    assert.equal(terrace.geometry,flat);
  }
});

test('small, moving, double-sided, partially drawn and reflected batches stay original',()=>{
  const meshes=Array.from({length:6},()=>new InstancedMesh(new BoxGeometry(),new MeshStandardMaterial(),64));
  meshes[0].count=3;
  meshes[1].userData.districtBatch=.55;
  meshes[2].material.side=DoubleSide;
  meshes[3].geometry.setDrawRange(6,30);
  meshes[4].setMatrixAt(63,new Matrix4().makeScale(-1,1,1));
  meshes[5].userData.sliding=[0];
  const before=meshes.map(m=>m.geometry);
  const {apply}=run(meshes);
  const restore=apply(new Vector3(1,1,1).normalize());
  meshes.forEach((m,i)=>assert.equal(m.geometry,before[i]));
  restore();
});
