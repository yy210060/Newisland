import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, Object3D, Vector3 } from 'three';
import { satelliteBuilding, satellitesByIsland } from '../src/satellite-buildings.js';

function collect(id,index) {
  const parts = [];
  const transform = new Object3D();
  const unit = new Box3(new Vector3(-.5,-.5,-.5),new Vector3(.5,.5,.5));
  function record(shape,x,y,z,w,h,d,paint,yaw=0,tilt=0,finish='paint') {
    transform.position.set(x,y,z);
    transform.rotation.set(tilt,yaw,0);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    const bounds = unit.clone().applyMatrix4(transform.matrix);
    parts.push({ shape, bounds, finish });
  }
  satelliteBuilding({part:record,lamp:(...args)=>record('lamp',...args)},id,index);
  return parts;
}

test('all 44 satellite exhibits fit their plinth and support their rooftop and night details',()=>{
  let count = 0;
  for(const [id,nodes] of Object.entries(satellitesByIsland)) for(const [index,[name]] of nodes.entries()) {
    const parts = collect(id,index);
    const batches = new Set(parts.map(p=>p.shape+'/'+p.finish));
    assert.ok(batches.size<=15,name+' draw budget');
    assert.ok(parts.some(p=>p.shape==='lamp'),name+' night lighting');
    for(const {bounds:{min,max}} of parts) {
      const radius = Math.hypot(Math.max(-min.x,max.x),Math.max(-min.z,max.z));
      assert.ok(radius<2.48 && max.y<5.18 && min.y>1.61,name+' footprint and pin clearance');
    }
    // Propagate physical support from the plinth through the model. Include
    // a small tolerance for recessed lamps and window trim.
    const pending = new Set(parts);
    const attached = parts.filter(p=>p.bounds.min.y<=1.645);
    for (const anchor of attached) pending.delete(anchor);
    for (const anchor of attached) {
      const box = anchor.bounds.clone().expandByScalar(.009);
      for(const part of pending) if(box.intersectsBox(part.bounds)) {
        attached.push(part);
        pending.delete(part);
      }
    }
    assert.equal(pending.size,0,name+' floating parts '+JSON.stringify([...pending]));
    count++;
  }
  assert.equal(count,44);
});

test('the club room has a centred shallow ramp between handrails',()=>{
  const parts = collect('disability',1);
  const ramp = parts.find(p=>p.finish==='stone' && p.bounds.max.z>2.34);
  assert.ok(ramp);
  const {min,max} = ramp.bounds;
  assert.ok(Math.abs(min.x+max.x)<1e-8);
  assert.ok(min.z<.84 && min.y<=1.645 && max.y>=1.77);
  const rails = parts.filter(p=>p.finish==='metal' && p.bounds.max.z>2.2 && p.bounds.min.y>2);
  assert.equal(rails.length,2);
  assert.ok(rails[0].bounds.max.x<-.4 && rails[1].bounds.min.x>.4);
});
