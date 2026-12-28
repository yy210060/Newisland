import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {dailyLinks,groundById,links} from '../src/islands.js';
import {bridgePath} from '../src/bridges.js';
import {makeTerrain,shore} from '../src/terrain.js';
import {railPoint} from '../src/rail-geometry.js';
import {duckPosition} from '../src/plaza-ferry.js';
import {ferryCurve,sailLoop} from "../src/inshore-lanes.js";
import {legs,approaches} from '../src/west-bay.js';

test('Intertidal geometry stays inside the original batch, below the promenade and outside transport corridors',()=>{
  const paths=[];
  for(const [a,b] of [...dailyLinks,...links]) paths.push(bridgePath(a,b));
  paths.push(...legs,...approaches().map(a=>a.path));
  const avoid=[];
  for(const path of paths)for(let i=1;i<path.length;i++) {
    const steps=Math.ceil(path[i].distanceTo(path[i-1])*3);
    for(let j=0;j<=steps;j++)avoid.push(path[i-1].clone().lerp(path[i],j/steps));
  }
  for(let i=0;i<2400;i++) {
    const p=new Vector3();duckPosition(i/12,p,new Vector3());
    const sail=new Vector3();sailLoop(i*Math.PI/1200,sail);
    avoid.push(railPoint(i/2400),p,sail,ferryCurve.getPoint(i/2400));
  }
  const excluded=['beach-island','harbor-island','migration','transitional-justice','airport-island','okinawa','red-tile-village'];
  let featured=0,faces=0;
  for(const island of groundById.values()){
    const g=makeTerrain(island).children[0].geometry;
    assert.equal(g,makeTerrain(island).children[0].geometry);
    assert.equal(g.groups.length,2);
    const from=g.userData.tidalStart, to=g.groups[1].start;
    if(excluded.includes(island.id))assert.equal(from,to);
    if(from===to)continue;
    featured++;
    faces+=(to-from)/3;
    const near=avoid.filter(p=>Math.hypot(island.x-p.x,island.z-p.z)<island.radius*1.6+4);
    const v=new Vector3();
    for(let i=from;i<to;i++){
      v.fromBufferAttribute(g.attributes.position,g.index.getX(i));
      const r=shore(Math.atan2(v.z/island.along,v.x),island.radius,island.seed);
      assert.ok(v.y<.57 && Math.hypot(v.x,v.z/island.along)>r*.925,island.id);
      assert.ok(near.every(p=>(p.x-island.x-v.x)**2+(p.z-island.z-v.z)**2>2.2**2),island.id);
    }
  }
  assert.equal(featured,17);
  assert.ok(faces<20000);
});
