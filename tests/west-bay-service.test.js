import test from 'node:test';
import assert from 'node:assert/strict';
import {westPosition} from '../src/west-bay-position.js';
import {westDepartures,westPeriod,calls} from '../src/west-bay-service.js';
import {stops} from '../src/west-bay.js';

test('B1 uses both cabs, stops on the platform side and returns on the same service clock',()=>{
  for(const {stop,arrive,leave} of calls){
    const {x,z}=stops[stop];
    const mid=westPosition(arrive+2);
    assert.equal(mid.door,1);
    assert.equal(mid.velocity,0);
    assert.equal(mid.x,x);assert.equal(mid.z,z);
    assert.ok(stop===1?-mid.side*Math.sin(mid.yaw)>.99:mid.side*Math.cos(mid.yaw)>.99);
    assert.equal(westPosition(leave).door,0);
    assert.equal(westPosition(leave-1).forward===mid.forward,stop===2);
    assert.deepEqual(westPosition(arrive+2+westPeriod*300),mid);
    assert.equal(westDepartures(arrive+2)[0].wait,leave-arrive-2);
    assert.equal(westDepartures(arrive+2)[0].boarding,true);
  }
});
test('B1 has no abrupt motion, opens only when docked and stays below cruising speed',()=>{
  let last=westPosition(-.05);
  for(let n=0;n<westPeriod*20;n++){
    const now=westPosition(n/20);
    assert.ok(Math.abs(now.velocity)<1.61);
    assert.ok(Math.hypot(now.x-last.x,now.z-last.z)<.081);
    assert.ok(Math.abs(Math.sin((now.yaw-last.yaw)/2))<.025);
    if(now.door>0) assert.ok(now.atStop);
    last=now;
  }
});

import {Vector3,Line3} from 'three';
import {legs,halfWidth,roadY} from '../src/west-bay.js';
test('B1 keeps its tapered ends within the guideway during turn-in and pull-out',()=>{
  const centers=legs.map(line=>line.slice(1).map((b,i)=>new Line3(line[i],b))).flat();
  const corner=new Vector3(), near=new Vector3();
  let widest=0;
  for(let i=0;i<westPeriod*8;i++){
    const {x,z,yaw,leg,atStop}=westPosition(i/8);
    if(atStop)continue;
    const sine=Math.sin(yaw),cosine=Math.cos(yaw);
    for(const along of [-1.725,-1,1,1.725]){
      const reach=Math.abs(along)>1?.52:.64;
      for(const lateral of [reach,-reach]){
        corner.set(x+sine*along+cosine*lateral,roadY,z+cosine*along-sine*lateral);
        // End caps extend another 2.5 units at the terminal stops.
        if(corner.z<stops[0].z||corner.z>stops[3].z||corner.x>stops[1].x&&Math.abs(corner.z-stops[1].z)<1)continue;
        let d=Infinity;
        for(const line of centers)d=Math.min(d,line.closestPointToPoint(corner,true,near).distanceTo(corner));
        widest=Math.max(widest,d);
      }
    }
  }
  assert.ok(widest<halfWidth-.04,'B1 swept half width '+widest);
});
