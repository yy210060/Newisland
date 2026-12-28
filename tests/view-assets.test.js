import assert from 'node:assert/strict';
import {test} from 'node:test';
import {Group,Frustum,Matrix4,OrthographicCamera} from 'three';
import {viewAssets} from '../src/view-assets.js';
import {whaleDue} from '../src/marine-scenery.js';
test('distant exhibits warm up separately in a padded view, and only once after explicit navigation',()=>{
  const camera=new OrthographicCamera(-5,5,5,-5,.1,100);
  const root=new Group(),first=new Group(),second=new Group();
  root.position.set(4,0,-5);first.position.x=4;second.position.x=18;
  root.add(first,second);
  const loads=[];
  const assets=viewAssets([[first,async()=>loads.push(1),4],[second,async()=>loads.push(2),4]]);
  const frustum=new Frustum().setFromProjectionMatrix(new Matrix4().copy(camera.projectionMatrix));
  assets.request(frustum);assets.request(frustum);
  assert.deepEqual(loads,[1]);
  assert.equal(assets.pending,true);
  assets.request();assets.request();
  assert.deepEqual(loads,[1,2]);
  assert.equal(assets.pending,false);
});
test('mobile loads the whale ahead of its first swim, never on a still map',()=>{
  assert.equal(whaleDue(0,false),false);
  assert.equal(whaleDue(25,false),true);
  assert.equal(whaleDue(25,true),false);
  assert.equal(whaleDue(5000,false),true);
});
