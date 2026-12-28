import test from 'node:test';
import assert from 'node:assert/strict';
import {Box3,Vector3,Raycaster} from 'three';
import {ferryCurve} from '../src/inshore-lanes.js';
import {createCoastalLife} from '../src/coastal-life.js';
import {groundById} from '../src/islands.js';
import {pierHeight} from '../src/fishing-pier.js';
import {extras,dutyPose} from '../src/scene-routine.js';

const quay=groundById.get('harbor-island');
test('harbor hardware is fixed at the hinge, clear of the fishing route and not interactive',()=>{
  const {harbor,update}=createCoastalLife([]);
  const fisher=extras.find(p=>p.role==='fisher');
  const stairs=harbor.getObjectByName('harbor-gangway');
  const deck=harbor.getObjectByName('harbor-pontoon');
  const guide=harbor.getObjectByName('harbor-moorings');
  assert.equal(harbor.children.length,3);
  assert(harbor.children.reduce((sum,p)=>sum+p.geometry.index.count/3,0)<6500);
  for(const part of harbor.children)assert(part.geometry.attributes.position.array.every(Number.isFinite));
  const tides=[];
  for(let t=0;t<240;t+=.25){
    update(t,quay,4,t>120,false);
    const p=dutyPose(fisher,t,false);
    assert(p.x<.35);
    assert.equal(guide.position.y,0);
    assert.equal(stairs.position.y,pierHeight);
    assert(Math.abs(pierHeight-stairs.scale.y*(pierHeight+.195)-deck.position.y)<1e-6);
    tides.push(deck.position.y);
  }
  assert(Math.max(...tides)-Math.min(...tides)>.06);
  for(const zoom of [1,5,10]){
    update(0,quay,zoom,true,false);
    assert(harbor.visible);
    assert.equal(deck.position.y,tides[0]);
  }
  const bounds=new Box3().setFromObject(harbor);
  assert(bounds.min.x>quay.x+.8);
  const ray=new Raycaster(new Vector3(quay.x+4,8,quay.z+4.7),new Vector3(0,-1,0));
  assert.deepEqual(ray.intersectObject(harbor,true),[]);
});

test('the entire ferry turning circle clears the pontoon and ladder',()=>{
  const {harbor}=createCoastalLife([]);
  const bounds=new Box3().setFromObject(harbor);
  // A conservative horizontal envelope includes piles, ropes and fenders
  // throughout the rise and fall of the floating deck.
  bounds.min.y=-Infinity;
  bounds.max.y=Infinity;
  for(const p of ferryCurve.getPoints(3000))assert(bounds.distanceToPoint(p)>1.45+.50);
});
