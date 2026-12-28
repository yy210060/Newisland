import {test} from 'node:test';
import assert from 'node:assert/strict';
import {groundById,planScale,regularIslands} from '../src/islands.js';
import {islandTopOutline} from '../src/terrain.js';
import {bridgePath,housingTransfer} from '../src/bridges.js';
import {railPoint} from '../src/rail-geometry.js';
import {blockedOutdoorConnections} from '../src/routes.js';

test('expanded districts preserve the north/south egg axis, shore channels and clear paths',()=>{
  const axis=[[1,-1],[-22,-24],[23,-32],[8,-56],[-28,1],[-21,26],[32,-.8],[-22,51],[12,44],[16,21],[-5,72]];
  for(const [index,{x,z}] of regularIslands.entries()){
    const scale=index?planScale:1;
    assert.deepEqual([x,z],axis[index].map((n,i)=>n*scale-(index===10 && i===1?1.8:0)));
  }
  const rings=Array.from(groundById.values(),islandTopOutline);
  const rail=Array.from({length:1440},(_,i)=>railPoint(i/1440));
  for(const [i,points] of rings.entries())for(const p of points){
    for(const other of rings.slice(i+1))assert.ok(other.every(q=>(p.x-q.x)**2+(p.z-q.z)**2>1.8**2));
    assert.ok(rail.every(q=>(p.x-q.x)**2+(p.z-q.z)**2>2**2));
  }
  assert.deepEqual(blockedOutdoorConnections,[]);
});
test('the pedestrian station spur meets the residential deck with no step',()=>{
  const [,a,b]=bridgePath('housing','housing-services-island');
  const {path,joint}=housingTransfer;
  assert.ok(Math.abs(a.distanceTo(joint)+b.distanceTo(joint)-a.distanceTo(b))<1e-5);
  assert.equal(path.at(-2).y,joint.y);
  for(let i=2;i<path.length;i++)assert.ok(Math.abs(path[i].y-path[i-1].y)<.25*path[i].distanceTo(path[i-1]));
});
