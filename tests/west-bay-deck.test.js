import test from 'node:test';
import assert from 'node:assert/strict';
import {Line3,Vector3,ShapeUtils} from 'three';
import {westBayDeck,edges} from '../src/west-bay-deck.js';
import {legs,stops,bayBounds,halfWidth,approaches} from '../src/west-bay.js';
import {railPoint} from '../src/rail-geometry.js';
import {groundById,ranges} from '../src/islands.js';
import {coastline} from '../planning/transport.mjs';
const sample=legs.flat().map(p=>p.clone().setY(0));
const rail=Array.from({length:1200},(_,i)=>railPoint(i/1200).setY(0));
const coast=[...groundById.values(),...ranges].map(island=>coastline(island).map(([x,z])=>new Vector3(x,0,z)));
const target=new Vector3();
test('West Bay leaves a channel around the main deck and along the B1 busway',()=>{
  const {west,east,north,south}=bayBounds;
  const gap=({x,z})=>Math.hypot(Math.max(0,west-x,x-east),Math.max(0,north-z,z-south));
  for(const ring of [...coast,rail]){
    let near=Infinity;
    for(const [i,p] of ring.entries()){
      const edge=new Line3(p,ring[(i+1)%ring.length]);
      for(let t=0;t<1;t+=.1) assert.ok(gap(edge.at(t,target))>3);
      for(const center of sample)near=Math.min(near,edge.closestPointToPoint(center,true,target).distanceTo(center));
    }
    assert.ok(near>3);
  }
});
test('Y junction is a single simple deck and docks line up with all four stops',()=>{
  const loop=edges(halfWidth).flat();
  const triangles=ShapeUtils.triangulateShape(loop,[]);
  const sum=triangles.reduce((n,tri)=>n+Math.abs(ShapeUtils.area(tri.map(i=>loop[i]))),0);
  assert.ok(Math.abs(sum-Math.abs(ShapeUtils.area(loop)))<1e-5);
  legs.forEach((leg,i)=>{
    for(const [k,p] of [leg[0],leg.at(-1)].entries())assert.deepEqual([p.x,p.z],[stops[i+k].x,stops[i+k].z]);
  });
  const deck=westBayDeck();
  assert.equal(deck.children.length,2);
  assert.ok(deck.children[0].geometry.attributes.position.array.every(Number.isFinite));
  for(const {path} of approaches()) assert.ok(path.every(pt=>pt.y===1.65));
});

import {Raycaster} from 'three';
import {makeTerrain} from '../src/terrain.js';
import {streetLayout} from '../src/street-layout.js';
test('five passenger paths meet real, paved island surfaces without a lip or an open seam',()=>{
  const deck=westBayDeck(),cast=new Raycaster();
  const down=new Vector3(0,-1,0);
  deck.updateMatrixWorld(true);
  cast.far=.46;
  for(const {island,path} of approaches()){
    const ground=groundById.get(island),terrain=makeTerrain(ground);
    terrain.updateMatrixWorld(true);
    const a=path[0],b=path.at(-1),dir=b.clone().sub(a).normalize();
    assert.ok(streetLayout(ground).walks.some(w=>w.lines.some(line=>{
      const [x,z]=line.at(-1);
      return Math.hypot(x+ground.x-b.x,z+ground.z-b.z)<.001;
    })));
    for(const x of [-.32,0,.32])for(let n=0;n<=60;n++){
      const at=a.clone().lerp(b,n/60).add(new Vector3(dir.z*x,.35,-dir.x*x));
      cast.set(at,down);
      const hit=cast.intersectObjects([terrain,deck])[0];
      assert.ok(hit&&Math.abs(hit.point.y-1.65)<.038,island+' at '+at.toArray());
    }
  }
});
