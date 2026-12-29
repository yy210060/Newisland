import {test} from 'node:test';
import assert from 'node:assert/strict';
import {streetPerformers,toss} from '../src/street-performers.js';
import {activity,prepareActivity} from '../src/scene-activities.js';
import {groundById} from '../src/islands.js';
import {walkwayOpen} from '../src/routes.js';

test('meal delivery and performance clear public paths, freeze on pause and follow hours',()=>{
  for(const a of streetPerformers){
    const job=prepareActivity(a);
    const get=(t,hour,still=false)=>activity(a,job,t,still,null,{hour});
    assert(get(1,5).hidden && !get(1,12).hidden);
    assert.deepEqual(get(12,13,true),get(22,13,true));
    for(let i=0;i<360;i++){
      const p=get(i/10,12);
      assert(walkwayOpen(groundById.get(a.island),p.x,p.z,.335));
    }
  }
});
test('three coloured balls alternate palms at a steady tempo, including at the clock wrap',()=>{
  for(let i=0;i<3;i++){
    const t=i*.48;
    assert(Math.abs(Math.abs(toss(t,i)[0])-.221)<.001);
    assert(toss(t+.6,i)[1]>1.2);
    assert(toss(t,i)[0]*toss(t+1.25,i)[0]<0);
    for(let n=0;n<320;n++){
      const p=toss(n/60,i),q=toss((n+1)/60,i);
      assert(Math.hypot(p[0]-q[0],p[1]-q[1])<.054);
    }
  }
});
