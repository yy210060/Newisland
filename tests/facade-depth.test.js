import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4 } from 'three';
import { placesById } from '../src/places.js';
import { makeLandmarks } from '../src/models.js';
import { materialFor } from '../src/materials.js';
import { roofscape } from '../src/roofscape.js';
import { landmarkLots } from '../src/architecture.js';

test('solar inverters use the service strips, clear the array and share its material batch', () => {
  for (const id of ['labor', 'school', 'office', 'fire', 'police']) {
    const [w,d] = id === 'labor' ? landmarkLots[id].slice(2) : placesById.get(id).size;
    const parts = [];
    roofscape({part:(...args)=>parts.push(args)},id,0,0,0,w,d);
    const slats = parts.filter(p=>p[9] > 0);
    assert.equal(slats.length,8);
    for (const [shape,x,y,z,width,height,depth,,,tilt,finish] of slats) {
      assert.equal(shape,'box');
      assert.equal(finish,'metal');
      assert.ok(Math.abs(x)-width/2>w*.375 && Math.abs(x)+width/2<w/2);
      assert.ok(y-(height+depth)/2>0 && tilt<Math.PI/4);
      assert.ok(Math.abs(z)+(height+depth)/2<d/2);
    }
  }
});

test('automatic doors have a fixed sensor above moving leaves and side bays have a projecting lintel',()=>{
  const city = makeLandmarks(()=>{});
  const m = new Matrix4();
  let entries=0;
  city.traverse(group=>{
    if (!group.userData.doorSensor) return;
    const [x,y,z] = group.userData.doorSensor;
    let sensor, leaves=0, lintels=0;
    for (const batch of group.children) {
      if (!batch.isInstancedMesh) continue;
      for (let i=0;i<batch.count;i++) {
        batch.getMatrixAt(i,m);
        const a=m.elements;
        if (batch.material===materialFor('glass') && a[14]>z+.28 && Math.abs(a[12]-x)<.01) {
          assert.ok(!batch.userData.sliding?.some(p=>p.index===i));
          sensor = a[13]-a[5]/2-y;
        }
        if (batch.userData.sliding?.some(p=>p.index===i)) leaves=Math.max(leaves,a[13]+a[5]/2-y);
        if (batch.material===materialFor('stone') && Math.abs(a[0]-.181)<1e-5 && Math.abs(a[10]-.51)<1e-5)
          lintels++;
      }
    }
    assert.ok(sensor>leaves && leaves>1.2,group.userData.place);
    assert.ok(lintels>=2,group.userData.place);
    entries++;
  });
  assert.ok(entries>=6);
});
