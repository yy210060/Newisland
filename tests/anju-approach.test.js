import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group, Raycaster, Vector3} from 'three';
import {housingTransfer} from '../src/bridges.js';
import {addAnjuApproach} from '../src/anju-approach.js';
import {nightBatch, setNightLights} from '../src/night-lighting.js';

const ramp=housingTransfer.path.slice(1,-1), group=new Group(),lamps=[];
addAnjuApproach(group,ramp,lamps);

test('Anju has solid decking across the bend, a clear passage above and a closed underside',()=>{
  const pan=group.getObjectByName('housing-station-pan');
  const deck=group.getObjectByName('housing-station-ramp');
  const down=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.7);
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0),0,1);
  for(let i=1;i<ramp.length;i++){
    const a=ramp[i-1], b=ramp[i];
    const cross=new Vector3(b.z-a.z,0,a.x-b.x).normalize();
    for(let j=1;j<90;j++)for(const offset of [-.54,0,.54]){
      const p=a.clone().lerp(b,j/90).addScaledVector(cross,offset);
      down.ray.origin.copy(p).setY(p.y+1.5);
      const top=down.intersectObjects(group.children)[0];
      assert.ok(top && (top.object===deck || top.object===pan));
      assert.ok(Math.abs(top.point.y-p.y)<.09);
      up.ray.origin.copy(p).setY(p.y-1);
      const bottom=up.intersectObject(pan)[0];
      assert.ok(bottom && bottom.point.y<p.y-.20);
    }
  }
});

test('station spur fixtures share the bridge night cycle',()=>{
  const lights=nightBatch(lamps);
  assert.ok(lights.count>10);
  assert.equal(lights.visible,false);
  setNightLights(lights,true);
  assert.equal(lights.visible,true);
  setNightLights(lights,false);
  assert.equal(lights.visible,false);
});
