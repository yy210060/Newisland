import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groundById } from '../src/islands.js';
import { walkLoop } from '../src/routes.js';
import { distanceToFootway } from '../src/outdoor-paths.js';
import { overlapsCorridor, streetLayout } from '../src/street-layout.js';
import { buildKerbs, kerbBlocks, promenade } from '../src/promenade.js';

test('rounded routes cover resident centre lines and retain all door and bridge connections', () => {
  let count = 0;
  for (const g of groundById.values()) {
    const {walks,loop} = promenade(g);
    const original = streetLayout(g).walks;
    if (!loop.length) {
      assert.equal(walks,original);
      continue;
    }
    count++;
    assert.deepEqual(loop[0],loop.at(-1));
    const ring = walkLoop(g.id);
    assert.deepEqual(walks.slice(2),original.slice(1));
    assert.deepEqual(walks[1].lines,original[0].lines.slice(ring.length-1));
    const path = loop.map(([x,z])=>({x:x+g.x,z:z+g.z}));
    for(let i=1;i<ring.length;i++) for(let j=0;j<=10;j++) {
      const {x,z}=ring[i-1].clone().lerp(ring[i],j/10);
      assert.ok(path.some((p,k)=>k && distanceToFootway(x,z,path[k-1],p) < walks[0].width/2-.30),g.id);
    }
  }
  assert.ok(count>=20);
});

test('bevelled kerbs have real height, stay out of every protected route and leave natural paths clear',()=>{
  for (const g of groundById.values()) {
    const blocks=kerbBlocks(g,promenade(g));
    const {protectedRoutes}=streetLayout(g);
    if (['beach','village','okinawa'].includes(g.biome)) assert.equal(blocks.length,0);
    if (!blocks.length) continue;
    const mesh=buildKerbs(g,blocks,'#eeddbb');
    const {index,attributes:{position}}=mesh.geometry;
    mesh.geometry.computeBoundingBox();
    const {min,max}=mesh.geometry.boundingBox;
    assert.ok(max.y>1.78 && min.y<1.65);
    for (let i=0;i<index.count;i+=3) {
      const triangle=[0,1,2].map(k=>{
        const v=index.getX(i+k);
        return [position.getX(v),position.getZ(v)];
      });
      assert.ok(!protectedRoutes.some(r=>overlapsCorridor(triangle,r)),g.id);
    }
    mesh.geometry.dispose();
  }
});
