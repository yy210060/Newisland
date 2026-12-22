import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {groundById} from '../src/islands.js';
import {footPath} from '../src/routes.js';
import {residents} from '../src/citizens.js';
import {createWalkers} from '../src/walkers.js';
import {terraces,entranceLine,terraceBase} from '../src/terraces.js';
import {terraceArt} from '../src/terrace-art.js';
import {elevation} from '../src/terrain.js';

for(const [id,t] of Object.entries(terraces)){
  test(id+' has a raised crown, real steps and a continuous two-run ramp',()=>{
    const island=groundById.get(t.island);
    assert.ok(elevation(...t.lot.slice(0,2),island)>terraceBase+.1);
    const mesh=terraceArt(t);
    mesh.updateMatrixWorld();
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
    const ramp=entranceLine(t,true).map(p=>new Vector3(...p));
    const stairs=entranceLine(t,false).map(p=>new Vector3(...p));
    assert.ok(ramp[0].equals(stairs[0]) && ramp.at(-1).equals(stairs.at(-1)));
    const street=footPath(id,'tower',true,true);
    for(const [i,p] of ramp.entries()){
      assert.ok(p.clone().add(new Vector3(island.x,0,island.z)).distanceTo(street[i])<.001);
      if(!i)continue;
      const d=p.clone().sub(ramp[i-1]);
      assert.ok(Math.abs(d.y)<=Math.hypot(d.x,d.z)/12+.0001);
      for(let j=0;j<=10;j++){
        const q=ramp[i-1].clone().lerp(p,j/10);
        ray.ray.origin.copy(q).y+=1;
        const hit=ray.intersectObject(mesh)[0];
        assert.ok(hit && Math.abs(hit.point.y-q.y)<.012,JSON.stringify([q,hit?.point]));
      }
    }
    assert.equal(stairs.filter((p,i)=>i&&p.y<stairs[i-1].y-.01).length,t.steps);
  });
}

test('campus staff use the steps on foot and the switchback by wheelchair',()=>{
  const people=residents.filter(p=>p.job.at==='campus');
  const walkers=createWalkers({}),epoch=Date.UTC(2026,11,22);
  const island=groundById.get('soochow');
  const t=terraces.campus;
  const seen=new Set();
  for(const p of people){
    walkers.setLife({epoch,states:[{...p,phase:'commute-work',from:p.home,destination:'campus',startsAt:epoch,endsAt:epoch+65000}]});
    for(let s=45;s<65;s+=.08){
      walkers.update(s,epoch+s*1000);
      const pos=walkers.lookup(p.id);
      if(pos.z-island.z<t.door || pos.z-island.z>t.bottom || pos.y<1.77) continue;
      if(p.usesWheelchair && pos.x-island.x>t.last)seen.add('ramp');
      if(!p.usesWheelchair && Math.abs(pos.x-island.x)<.1 && pos.z-island.z>t.top)seen.add('stairs');
    }
  }
  assert.deepEqual(seen,new Set(['ramp','stairs']));
});
