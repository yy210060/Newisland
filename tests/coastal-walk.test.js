import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {bridgePath,bridgeLobbies,makeBridges} from '../src/bridges.js';
import {coastalDepth,coastalSpan} from '../src/coastal-walk.js';
import {groundById} from '../src/islands.js';
import {makeTerrain} from '../src/terrain.js';
import {footPath} from '../src/routes.js';
import {railPoint} from '../src/rail-geometry.js';

const from='environment',to='beach-island';
const path=bridgePath(from,to);

test('the beach has a step-free crossing with two level entrances and a clear span over the train',()=>{
  for(const end of [from,to])assert.equal(bridgeLobbies.has(end),false);
  const [a,b]=coastalSpan(path);
  const rail=Array.from({length:1440},(_,i)=>railPoint(i/1440));
  assert.equal(path[0].y,path[1].y);
  assert.equal(path.at(-1).y,path.at(-2).y);
  assert.equal(a.y,b.y);
  assert.ok(path[0].y<a.y);
  assert.deepEqual(bridgePath(to,from),[...path].reverse());
  let crosses=false;
  for(const [i,q] of path.slice(1).entries()){
    const p=path[i];
    const length=Math.hypot(q.x-p.x,q.z-p.z);
    assert.ok(length>.1&&Math.abs(q.y-p.y)*12<=length);
    const n=Math.ceil(length/.12);
    for(let j=0;j<=n;j++){
      const v=p.clone().lerp(q,j/n);
      const gap=Math.min(...rail.map(r=>Math.hypot(v.x-r.x,v.z-r.z)));
      if(gap<.25)crosses=true;
      if(gap<2.3){
        assert.equal(p,a);
        assert.equal(q,b);
        assert.ok(v.y-coastalDepth>rail[0].y+.041+1.36+.5,'Matra roof clearance');
      }
    }
  }
  assert.ok(crosses);
  for(const ramp of [false,true]){
    const walk=footPath('environment:0','beach',true,ramp);
    for(const p of path)assert.ok(walk.some(v=>p.distanceTo(v)<1e-5));
    const onSand=walk.slice(walk.findIndex(p=>p.equals(path.at(-1))));
    assert.ok(onSand.every(p=>p.y>=1.65),'arrival goes through the shallows');
  }
});

test('the rendered boardwalk supports both sides of the walking lane from rock to sand without a gap',()=>{
  const {group}=makeBridges();
  const deck=group.getObjectByName('bridge-deck:'+from+':'+to);
  assert.ok(deck);
  const floors=[deck,...[from,to].map(id=>makeTerrain(groundById.get(id)).children[0])];
  for(const mesh of floors)mesh.updateWorldMatrix(true,false);
  const ray=new Raycaster(),down=new Vector3(0,-1,0);
  for(const [i,b] of path.slice(1).entries()){
    const a=path[i], side=new Vector3(b.z-a.z,0,a.x-b.x).normalize();
    const steps=Math.ceil(a.distanceTo(b)/.11);
    for(let j=0;j<=steps;j++)for(const offset of [-.61,0,.61]){
      const origin=a.clone().lerp(b,j/steps).addScaledVector(side,offset);
      const y=origin.y;
      ray.set(origin.setY(y+1),down);
      const surface=ray.intersectObjects(floors,false).find(hit=>hit.face.normal.y>.5);
      assert.ok(surface&&Math.abs(surface.point.y-y)<.09,'span '+i+' at '+j+' / '+offset);
    }
  }
});
