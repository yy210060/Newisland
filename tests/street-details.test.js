import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { groundById } from '../src/islands.js';
import { bridgeLobbies, lobbyApproach } from '../src/bridges.js';
import { memorialId } from '../src/memorial.js';
import { buildKerbs, kerbBlocks, promenade } from '../src/promenade.js';
import { liftGuidance } from '../src/street-details.js';
import { buildStreetEdges } from '../src/street-edges.js';
import { groundHeight } from '../src/okinawa.js';
import { elevation } from '../src/terrain.js';

test('directional ribs lead to the lift sill and end in transverse warning dots',()=>{
  let count=0;
  for(const island of groundById.values()){
    const tops=[];
    liftGuidance(island,face=>{
      if(face.every(([,y])=>y>1.65)) tops.push(face);
    });
    const lobby=bridgeLobbies.get(island.id);
    if(!lobby || island.biome==='beach' || island.id===memorialId){
      assert.equal(tops.length,0);
      continue;
    }
    count++;
    assert.equal(tops.length,17,island.id);
    const {base,axis}=lobby;
    for(const [i,face] of tops.entries()){
      const lengths=face.map(([x,y,z])=>{
        assert.ok(y-elevation(x,z,island)>.015 && y-elevation(x,z,island)<.022);
        const u=x+island.x-base.x,v=z+island.z-base.z;
        assert.ok(Math.abs(u*axis.z-v*axis.x)<.36);
        const beforeDoor=-(u*axis.x+v*axis.z);
        assert.ok(beforeDoor>.79 && beforeDoor<lobbyApproach);
        return beforeDoor;
      });
      const span=Math.max(...lengths)-Math.min(...lengths);
      assert.ok(i<3 ? span>.38 && Math.min(...lengths)>1 : span<.06 && Math.max(...lengths)<1);
    }
    const blocks=kerbBlocks(island,promenade(island));
    const plain=buildKerbs(island,blocks,'#dbc7ac');
    const complete=buildKerbs(island,blocks,'#dbc7ac',liftGuidance);
    assert.equal(complete.geometry.index.count-plain.geometry.index.count,17*5*6);
    assert.equal(complete.children.length,0);
  }
  assert.equal(count,15);
});

test('drain slots are recessed within the kerb and neither beach nor memorial receives fittings',()=>{
  let total=0;
  for(const island of groundById.values()){
    const blocks=kerbBlocks(island,promenade(island));
    const mesh=buildKerbs(island,blocks,'#dbc7ac',liftGuidance);
    if(island.biome==='beach'){assert.equal(mesh,undefined);continue;}
    if(!mesh)continue;
    const positions=mesh.geometry.attributes.position;
    let slots=0;
    for(let i=0;i<positions.count;i+=4){
      if([0,1,2,3].every(j=>Math.abs(positions.getY(i+j)-1.658)<.0001))slots++;
    }
    if(island.id===memorialId)assert.equal(slots,0);
    total+=slots;
  }
  assert.ok(total>30);
});

test('vehicle kerb ends reach pavement level and are closed down into the terrain',()=>{
  for(const id of ['okinawa','civic-services-island']){
    const island=groundById.get(id), ground=new Group();
    const mesh=buildStreetEdges(island,ground);
    const p=mesh.geometry.attributes.position;
    let dropped=0, raised=0, buried=0;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i);
      const h=p.getY(i)-(id==='okinawa'?groundHeight(x,z):elevation(x,z,island));
      if(Math.abs(h-.019)<.0001) dropped++;
      // The short fire lane has overlapping tapers at its two ends.
      if(h>.10) raised++;
      if(h<-.015) buried++;
    }
    assert.ok(dropped && raised && buried,id);
    assert.equal(ground.children.length,1);
  }
});
