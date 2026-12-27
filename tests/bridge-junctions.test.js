import assert from 'node:assert/strict';
import test from 'node:test';
import { Matrix4, Raycaster, Vector3 } from 'three';
import { distanceToFootway } from '../src/outdoor-paths.js';
import { promenade } from '../src/promenade.js';
import { bridgeHeads, deckPoint, makeScooterBridge, westExit } from '../src/scooter-bridge.js';

test('both junctions have continuous rounded kerbs with level pedestrian openings',()=>{
  const {group}=makeScooterBridge();
  group.updateMatrixWorld();
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.3);
  for(const {island,start,end,z} of bridgeHeads){
    const kerb=group.getObjectByName(island.id+'-junction-kerb');
    const edge=group.getObjectByName(island.id+'-bridge-junction').geometry.attributes.position;
    const point=i=>new Vector3().fromBufferAttribute(edge,i);
    const grade=deckPoint(z).y;
    for(let i=1;i<edge.count;i++){
      const a=point(i-1),b=point(i);
      if(i>1)assert.ok(a.clone().sub(point(i-2)).angleTo(b.clone().sub(a))<Math.PI/12);
      const middle=a.lerp(b,.5);
      const gate=Math.abs(middle.x-island.x-end)<.001 ||
        (island.id===westExit.island && Math.abs(middle.x-island.x-start)<.001 && Math.abs(middle.z-z)<.65);
      if(gate)continue;
      ray.ray.origin.copy(middle).y+=.2;
      const hit=ray.intersectObject(kerb,false)[0];
      assert.ok(hit && Math.abs(hit.point.y-grade-.059)<.003,island.id+' edge '+i);
    }
    const gates=[[end,1.74]];
    if(island.id===westExit.island)gates.push([start,westExit.width]);
    for(const [x,width] of gates)for(let i=-10;i<=10;i++){
      ray.ray.origin.set(island.x+x,grade+.2,z+i*(width-.01)/20);
      assert.equal(ray.intersectObject(kerb,false).length,0);
    }
  }
});

test('the seven stripes at each crossing follow the island promenade from edge to edge',()=>{
  const {group}=makeScooterBridge();
  const matrix=new Matrix4(),size=new Vector3();
  for(const {island,z} of bridgeHeads){
    const {loop,walks}=promenade(island);
    const ring=loop.map(([x,z])=>({x:x+island.x,z:z+island.z}));
    const distance=({x,z})=>Math.min(...ring.slice(1).map((p,i)=>distanceToFootway(x,z,p,ring[i])));
    let stripes=0;
    for(const mesh of group.children.filter(m=>m.isInstancedMesh))for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      size.setFromMatrixScale(matrix);
      if(size.y>.02 || size.z<1.4 || size.x>.15)continue;
      const centre=new Vector3().setFromMatrixPosition(matrix);
      if(Math.abs(centre.z-z)>12)continue;
      stripes++;
      assert.ok(distance(centre)<.05);
      for(const t of [-.5,.5]){
        const tip=new Vector3(0,0,t).applyMatrix4(matrix);
        assert.ok(Math.abs(distance(tip)-walks[0].width/2)<.08);
        assert.ok(Math.abs(tip.y-deckPoint(tip.z).y-.007)<.001);
      }
    }
    assert.equal(stripes,7);
  }
});
