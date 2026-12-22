import test from 'node:test';
import assert from 'node:assert/strict';
import { Raycaster, Vector3 } from 'three';
import { bridgeHeads, circuit, deckPoint, makeScooterBridge, walkwayPoint, scooterPoint } from '../src/scooter-bridge.js';
import { groundById } from '../src/islands.js';
import { places } from '../src/places.js';
import { buildPocketDetails } from '../src/pocket-details.js';
import { districtPlots } from '../src/district-layout.js';
import { satelliteBuilding, satellitesByIsland } from '../src/satellite-buildings.js';
import { residents } from '../src/citizens.js';
import { footPath, usesPromenade, pathDistance, railItinerary } from '../src/routes.js';
import { createWalkers } from '../src/walkers.js';

test('road and both junctions clear buildings, kiosks and public squares',()=>{
  for (const id of ['mall-island','housing-services-island']) {
    const island=groundById.get(id);
    const plots=[...places.filter(p=>p.island===id),...buildPocketDetails({part(){}},island)]
      .map(p=>[...p.local,...p.size]);
    plots.push(districtPlots[id]);
    for(let z=-10;z<=38;z+=.02) {
      const x=deckPoint(z).x-island.x;
      for (const [u,v,w,d] of plots) {
        if(Math.abs(z-island.z-v)>d/2) continue;
        assert.ok(Math.abs(x-u)>w/2+.99,id+' at '+z);
      }
    }
  }
});

test('scooters follow the deck continuously, including turns and loop seam',()=>{
  for(let d=0;d<circuit;d+=.012) {
    const p=scooterPoint(d), center=deckPoint(p.z);
    assert.ok(Math.abs(p.x-center.x)<=.461);
    assert.equal(p.y,center.y);
    assert.ok(p.distanceTo(scooterPoint(d+.012))<.017);
  }
  assert.ok(scooterPoint(circuit).equals(scooterPoint(0)));
});
test('riders yield before the crossing, queue, resume and respect reduced motion',()=>{
  const bridge=makeScooterBridge(), bikes=bridge.group.children.slice(-4);
  for(let n=1;n<1800;n++) bridge.update(n/30,false,[deckPoint(1)]);
  assert.ok(bikes.some(b=>Math.abs(Math.abs(b.position.z-1)-1.68)<.12));
  for (const a of bikes) for(const b of bikes) if(a!==b) assert.ok(a.position.distanceTo(b.position)>.72);
  const before=bikes.map(b=>b.position.clone());
  bridge.update(60,true);
  bikes.forEach((b,i)=>assert.ok(b.position.equals(before[i])));
  bridge.update(60.05,false);
  assert.ok(bikes.some((b,i)=>b.position.distanceTo(before[i])>.02));
});
test('each of the thirteen satellite functions has a distinct three-dimensional profile',()=>{
  const profiles=new Map();
  for(const [id,nodes] of Object.entries(satellitesByIsland)) nodes.forEach(([,type],i)=>{
    const parts=[];
    satelliteBuilding({part:(...args)=>parts.push(args.slice(0,7)),lamp(){}},id,i);
    profiles.set(type,JSON.stringify(parts.filter(([, ,y, , ,h])=>y+h/2>3.54)));
  });
  assert.equal(new Set(profiles.values()).size,13);
});


test('both homes reach all three commercial destinations on a separate, two-way footway',()=>{
  for(const home of ['villa','villa-east']) for(const job of ['market','office','tower']) {
    for(const [from,to,side] of [[home,job,1],[job,home,-1]]) {
      const path = footPath(from,to), cycle = footPath(from,to,false);
      assert.ok(usesPromenade(path) && !usesPromenade(cycle));
      assert.ok(pathDistance(path)<pathDistance(cycle));
      const overSea = path.filter(p=>p.z>5 && p.z<30);
      assert.ok(overSea.length>=48);
      for(const p of overSea) {
        const floor = walkwayPoint(p.z,side*.385);
        assert.ok(Math.abs(p.x-floor.x)<.001 && Math.abs(p.y-floor.y-.05)<.001);
        assert.ok(deckPoint(p.z).x-p.x>1.7);
      }
      assert.equal(railItinerary({from,destination:to,startsAt:0,endsAt:200000},0),null);
    }
  }
});

test('residents really walk the bridge on a dry commute without switching to a bicycle',()=>{
  const walkers=createWalkers({});
  const workers=residents.filter(p=>['market','office','tower'].includes(p.job.at));
  assert.equal(workers.length,14);
  const epoch=Date.UTC(2026,11,22);
  walkers.setLife({epoch,states:workers.map(p=>({...p,phase:'commute-work',from:p.home,
    destination:p.job.at,startsAt:epoch,endsAt:epoch+90000}))});
  const seen=new Set();
  for(let t=10;t<87;t+=3) {
    walkers.update(t,epoch+t*1000);
    for(const p of workers) {
      const pos=walkers.lookup(p.id);
      if(pos.z<6 || pos.z>29) continue;
      seen.add(p.id);
      assert.equal(walkers.mode(p.id),'ground');
      assert.ok(pos.distanceTo(walkwayPoint(pos.z,.385))<.055);
    }
  }
  assert.equal(seen.size,workers.length);
});

test('both manual motorcycles have rolling wheels and freeze with reduced motion',()=>{
  const bridge=makeScooterBridge();
  assert.equal(bridge.group.children.filter(o=>o.name==='速克達').length,2);
  for(const [i,name] of ['運動檔車','復古檔車'].entries()) {
    const bike=bridge.group.getObjectByName(name);
    const wheel=bike.children[1], angle=wheel.rotation.x;
    bridge.update(i+1,false);
    assert.ok(wheel.rotation.x>angle);
    const moved=wheel.rotation.x;
    bridge.update(i+1.5,true);
    assert.equal(wheel.rotation.x,moved);
  }
});

test('both bridge approaches meet the street grade and support the complete riding line',()=>{
  const {group}=makeScooterBridge();
  group.updateMatrixWorld();
  const surfaces=group.children.filter(mesh=>mesh.isMesh && !mesh.isInstancedMesh && !mesh.name.includes('步道'));
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
  function check(p) {
    ray.ray.origin.copy(p).y+=.2;
    const hit=ray.intersectObjects(surfaces,false)[0];
    assert.ok(hit && Math.abs(hit.point.y-p.y)<.001,JSON.stringify(p));
  }
  for(const {island,start,end,z,sign} of bridgeHeads){
    const y=deckPoint(z).y;
    assert.ok(y>=1.65 && y-1.65<.005);
    for(let x=start+.2;x<end;x+=.08) check(new Vector3(island.x+x,y,z));
    for(let d=0;d<2;d+=.02) for(const side of [-.97,.97]) check(deckPoint(z+sign*d,side));
  }
  for(let d=0;d<circuit;d+=.035) check(scooterPoint(d));
});
