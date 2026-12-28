import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Matrix4,Vector3} from 'three';
import {createRidgeWildlife} from '../src/ridge-wildlife.js';
import {memorialIsland,okinawa,ranges} from '../src/islands.js';
import {terrainSampler} from '../src/terrain.js';
import {signalDeck} from '../src/alishan-lookout.js';
import {northHill} from '../src/north-hill-site.js';

test('wildlife stays on the five scenic ridges and respects distance, weather and reduced motion',()=>{
  const {group,update}=createRidgeWildlife();
  assert.equal(group.children.length,2);
  const [bodies,wings]=group.children;
  const poses=new Set();
  for(const g of [...ranges,okinawa]){
    update(0,g,4,false,false,true);
    assert.ok(group.visible);
    assert.deepEqual(group.position.toArray(),[g.x,0,g.z]);
    const pose=bodies.instanceMatrix.array.slice();
    const feathers=wings.geometry.attributes.position.array.slice();
    poses.add(pose.toString());
    update(3,g,4,false,false,true);
    assert.deepEqual(bodies.instanceMatrix.array,pose);
    assert.deepEqual(wings.geometry.attributes.position.array,feathers);
    update(3,g,4,false,false,false);
    assert.notDeepEqual(bodies.instanceMatrix.array,pose);
    assert.notDeepEqual(wings.geometry.attributes.position.array,feathers);
    for(const args of [[g,1,false,false],[g,3,true,false],[g,3,false,true],[memorialIsland,3,false,false]]){
      update(3,...args,false);
      assert.equal(group.visible,false);
    }
  }
  assert.equal(poses.size,5);
});

test('moving wings clear the terrain and remain within both shared buffers throughout flight',()=>{
  const {group,update}=createRidgeWildlife();
  const [bodies,wings]=group.children;
  const pos=wings.geometry.attributes.position;
  const p=new Vector3();
  for(const g of [...ranges,okinawa]){
    const ground=terrainSampler(g);
    for(let i=0;i<150;i++){
      update(i/5,g,3,false,false,false);
      assert.ok(bodies.count>0&&bodies.count<=bodies.instanceMatrix.count);
      const count=wings.geometry.drawRange.count;
      assert.ok(count>0&&count<=pos.count);
      for(let j=0;j<count;j++){
        p.fromBufferAttribute(pos,j);
        assert.ok(p.y>ground(p.x,p.z)+.4);
      }
    }
  }
});

test('squirrels land on the seat slats at both ends before sitting upright',()=>{
  const {group,update}=createRidgeWildlife();
  const bodies=group.children[0],m=new Matrix4();
  for(const [site,offset,first,height] of [[ranges.find(g=>g.profile==='tashan'),0,7,signalDeck+.4125],[okinawa,3.35,0,northHill.deck+.378]]){
    for(const t of [16,19,24,27]){
      update(t-offset,site,4,false,false,false);
      for(const foot of [11,19]){
        bodies.getMatrixAt(first+foot,m);
        const sole=m.elements[13]-m.elements[5]/2;
        assert.ok(Math.abs(sole-height)<.004);
      }
    }
  }
});
