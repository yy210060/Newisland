import test from 'node:test';
import assert from 'node:assert/strict';
import {Raycaster,Vector3} from 'three';
import {westBayBus} from '../src/west-bay-bus.js';
import {westBayDeck} from '../src/west-bay-deck.js';
import {westPosition} from '../src/west-bay-position.js';
import {westPeriod} from '../src/west-bay-service.js';
import {roadY} from '../src/west-bay.js';

test('the one night light draw stays on the busway through both curves and never catches clicks',()=>{
  const bus=westBayBus(),pool=bus.group.getObjectByName('west-bus-road-glow');
  assert.equal(pool.visible,false);
  assert.ok(!pool.material.depthWrite && pool.material.depthTest && !pool.castShadow);
  const cast=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.05);
  const deck=westBayDeck(),vertices=pool.geometry.attributes.position;
  deck.updateMatrixWorld();
  for(let i=0;i<vertices.count;i++){
    cast.ray.origin.fromBufferAttribute(vertices,i);
    const surface=cast.intersectObject(deck)[0];
    assert.ok(surface && Math.abs(surface.point.y-roadY)<1e-5,'road edge '+i);
    assert.equal(cast.intersectObject(pool).length,0);
  }
});

test('the road light follows both cab changes and braking but never the chassis roll',()=>{
  const bus=westBayBus(),pool=bus.group.getObjectByName('west-bus-road-glow');
  const {beam,brake}=pool.material.uniforms;
  const dirs=new Set(),ranges=new Set();
  for(let t=0;t<westPeriod;t+=.19){
    const state=westPosition(t);
    bus.update(state,false,true);
    assert.ok(pool.visible);
    assert.equal(beam.value.x,state.x);
    assert.equal(beam.value.y,state.z);
    const sign=state.forward?1:-1;
    assert.equal(beam.value.z,sign*Math.sin(state.yaw));
    assert.equal(beam.value.w,sign*Math.cos(state.yaw));
    assert.equal(!!brake.value,state.atStop || Math.abs(state.velocity)<.0001 || state.end-state.t<=4);
    dirs.add(sign);
    ranges.add(pool.geometry.drawRange.start);
  }
  assert.equal(dirs.size,2);
  assert.equal(ranges.size,2);
  bus.update(westPosition(2),true,false);
  assert.equal(pool.visible,false);
});
