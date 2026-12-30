import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Texture,Vector3} from 'three';
import {createObservatory} from '../src/observatory-model.js';
import {onObservatory,observatory} from '../src/observatory-site.js';
import {stories} from '../src/observatory-stories.js';

const exhibits=group=>group.children.filter(m=>m.name.startsWith('exhibit-'));
const vertices=(mesh,fn)=>{
  const v=new Vector3(),p=mesh.geometry.attributes.position;
  for(let i=0;i<p.count;i++)fn(v.fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld));
};

test('the model, locator and reader agree for all eight regional miniatures',()=>{
  const {group,globe,change,update,dispose}=createObservatory();
  assert.equal(exhibits(group)[0].name,'exhibit-hk');
  const pin=group.getObjectByName('observatory-location');
  const shapes=new Set();
  for(const story of stories){
    change(story.id,true);
    update(20,0,true);
    group.updateMatrixWorld();
    const layers=exhibits(group);
    assert.equal(layers.length,1);
    assert.equal(layers[0].name,'exhibit-'+story.id);
    const p=pin.position.clone().normalize(),toDegrees=180/Math.PI;
    assert.ok(Math.abs(Math.asin(p.y)*toDegrees-story.lat)<1e-6);
    assert.ok(Math.abs(Math.atan2(-p.z,p.x)*toDegrees-story.lon)<1e-6);
    assert.ok(Math.abs(pin.getWorldPosition(p).x)<1e-6 && p.z>globe.position.z);
    let calls=0,triangles=0;
    group.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      calls++;
      const geo=mesh.geometry;
      triangles+=geo.index.count/3;
      assert.ok(geo.attributes.position.count<65536);
      vertices(mesh,({x,y,z})=>{
        if(!Number.isFinite(x+y+z)||Math.hypot(x,z)>12.001)assert.fail('outside island footprint');
        if(y>1.85&&y<4&&onObservatory(observatory.x+x,observatory.z+z))
          assert.fail(mesh.name+' obstructs the shared promenade');
      });
    });
    assert.ok(calls<=8&&triangles<38000,story.id+' over budget');
    shapes.add(triangles);
  }
  assert.equal(shapes.size,stories.length);
  dispose();
});

test('changing exhibition interrupts a projection, keeps the floor fixed and disables motion when requested',()=>{
  const {group,globe,update,change,dispose}=createObservatory();
  const floor=group.getObjectByName('observatory-architecture');
  const light=group.getObjectByName('exhibition-projector');
  const lamps=group.getObjectByName('observatory-lighting').material;
  const day=lamps.color.r;
  const ferry=group.getObjectByName('victoria-harbour');
  update(8,1,false);
  assert.ok(ferry.position.x!==0 && lamps.color.r>day);
  update(9,1,true);
  assert.equal(ferry.position.length(),0);
  change('ua');
  update(9.6,1,false);
  const stage=exhibits(group)[0];
  assert.ok(stage.scale.x>0 && stage.scale.x<1);
  assert.equal(stage.scale.y,stage.scale.x);
  assert.equal(light.visible,true);
  change('jp');
  update(9.7,0,true);
  assert.equal(stage.parent,null);
  assert.equal(light.visible,false);
  assert.equal(exhibits(group)[0].scale.y,1);
  const orientation=globe.quaternion.clone();
  update(19,0,true);
  assert.ok(orientation.equals(globe.quaternion));
  change('kr');
  update(22,0,false);
  assert.equal(light.visible,false);
  assert.equal(group.getObjectByName('observatory-architecture'),floor);
  assert.equal(floor.position.length(),0);
  dispose();
});

test('changing model releases old batches, retaining only the externally owned earth chart',()=>{
  const texture=new Texture();
  let disposedTexture=0;
  texture.addEventListener('dispose',()=>disposedTexture++);
  const {group,globe,change,dispose}=createObservatory({texture});
  for(const story of stories.slice(1).concat(stories[0])){
    let disposed=0,resources=0;
    const previous=exhibits(group)[0];
    previous.traverse(o=>{
      if(!o.isMesh)return;
      for(const part of [o.geometry,o.material]){
        resources++;
        part.addEventListener('dispose',()=>disposed++);
      }
    });
    change(story.id);
    assert.equal(previous.parent,null);
    assert.ok(resources>=4);
    assert.equal(disposed,resources);
    assert.equal(globe.material.map,texture);
  }
  dispose();
  assert.equal(group.children.length,0);
  assert.equal(disposedTexture,0);
  texture.dispose();
});
