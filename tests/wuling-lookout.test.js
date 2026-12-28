import test from 'node:test';
import assert from 'node:assert/strict';
import { ranges } from '../src/islands.js';
import { buildMountainScenery } from '../src/mountain-scenery.js';
import { setNightLights } from '../src/night-lighting.js';

test('the Wuling approach follows the shoulder and keeps plantings clear of the traffic lane', () => {
  const parts=[];
  const {group}=buildMountainScenery({part(...args){parts.push(args);},lamp(){}},
    ranges.find(g=>g.profile==='hehuan'));
  const road=group.getObjectByName('wuling-road').geometry.attributes.position;
  const ramp=group.getObjectByName('wuling-platform-approach').geometry.attributes.position;
  const shoulder=new Set(),axis=[];
  for(let i=0;i<road.count;i+=13){
    shoulder.add([road.getX(i),road.getY(i),road.getZ(i)].join(','));
    axis.push([road.getX(i+6),road.getZ(i+6)]);
  }
  assert.ok(ramp.count>4);
  for(let j=0;j<ramp.count;j+=2){
    assert.ok(shoulder.has([ramp.getX(j),ramp.getY(j),ramp.getZ(j)].join(',')));
    assert.ok(ramp.getX(j+1)>ramp.getX(j));
  }
  for(const [type,x,,z,w] of parts){
    if(!['canopy','ridgeStone','cone'].includes(type))continue;
    assert.ok(axis.every(([a,b])=>Math.hypot(a-x,b-z)>1.08+w/2),[x,z].join(','));
  }
  const glow=group.getObjectByName('wuling-shielded-lights');
  for(const night of [false,true,false]){
    setNightLights(group,night);
    assert.equal(glow.visible,night);
  }
});
