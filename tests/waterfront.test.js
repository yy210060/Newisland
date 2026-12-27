import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {groundById} from '../src/islands.js';
import {boardwalk,deckLevel,makeBoardwalk,deckApproaches} from '../src/waterfront.js';
import {terrainSampler} from '../src/terrain.js';
import {walkLoop} from '../src/routes.js';
import {streetLayout} from '../src/street-layout.js';
import {railPoint} from '../src/rail-geometry.js';
import {bridgePath} from '../src/bridges.js';
import {links,dailyLinks} from '../src/islands.js';

const rail=Array.from({length:480},(_,i)=>railPoint(i/480));
const bridges=[...links,...dailyLinks].flatMap(([a,b])=>bridgePath(a,b).slice(1).flatMap((p,i)=>{
  const start=bridgePath(a,b)[i];
  return Array.from({length:48},(_,j)=>p.clone().lerp(start,j/48));
}));

test('both approaches of each waterfront meet the promenade at grade, away from trains and bridge decks',()=>{
  const piers=[];
  for(const island of groundById.values()) {
    const deck=boardwalk(island);
    if(!deck)continue;
    piers.push(island.id);
    const mesh=makeBoardwalk(island,{part(){},lamp(){}});
    const height=terrainSampler(island);
    const paths=deckApproaches(island,walkLoop(island.id).map(p=>[p.x-island.x,p.z-island.z]));
    assert.equal(paths.length,2);
    assert.ok(streetLayout(island).walks.some(w=>JSON.stringify(w.lines)===JSON.stringify(paths)));
    for(const [[x,z],[u,v]] of paths)for(let i=0;i<20;i++){
      const h=height(x+(u-x)*i/20,z+(v-z)*i/20);
      assert.ok(Math.abs(h-deckLevel)<.032,island.id+' '+h);
    }
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
    for(let i=0;i<=40;i++) {
      const t=i*.049-.98;
      for(const off of [0,.7,1.35,deck.extent(t)-.1]) {
        const [x,z]=deck.at(t,off);
        ray.ray.origin.set(x,3,z);
        assert.ok(Math.abs(ray.intersectObject(mesh)[0]?.point.y-deckLevel)<.0001,island.id+' '+[x,z]);
        for (const path of [rail,bridges]) assert.ok(path.every(p=>Math.hypot(p.x-island.x-x,p.z-island.z-z)>1.52),island.id);
      }
    }
    mesh.geometry.dispose();
  }
  assert.deepEqual(piers.sort(),['care-island','environment','housing-services-island','soochow']);
});
