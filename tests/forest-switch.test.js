import test from 'node:test';
import assert from 'node:assert/strict';
import { Color, Group, Matrix4 } from 'three';
import { forestSwitch, sidingPath, signalAspect } from '../src/forest-switch.js';
import { forestRailCurve, forestLapSeconds } from '../src/forest-rail.js';
import { forestRailArt } from '../src/rail-art.js';
import { terrainSampler } from '../src/terrain.js';
import { ranges } from '../src/islands.js';

const island = ranges.find(r=>r.profile==='tashan');
const curve = forestRailCurve(island);
const length = curve.getLength();

test('Alishan siding keeps the running gauge and ends clear of the train',()=>{
  const path=sidingPath(curve);
  assert.ok(path.at(-1).separation>1.8 && path[0].separation<.1);
  for(const [i,{left,right,separation}] of path.entries()) {
    const gauge=Math.hypot(left[0]-right[0],left[2]-right[2]);
    assert.ok(Math.abs(gauge-forestRailArt.gauge)<1e-6);
    assert.equal(left[1],right[1]);
    if(i>0)assert.ok(separation>path[i-1].separation);
  }
});

test('Alishan signals follow the train on successive laps with one active lens per pole',()=>{
  const group=new Group(),parts=[];
  const update=forestSwitch({part:(...args)=>parts.push(args)},group,terrainSampler(island),()=>{},curve);
  const lamps=group.getObjectByName('alishan-block-signals');
  assert.ok(parts.every(([,x,y,z,w,h,d])=>[x,y,z,w,h,d].every(Number.isFinite) && Math.min(w,h,d)>0));
  const rails=curve.getSpacedPoints(400);
  for(const [index,post] of [.856,.969].entries()) {
    const matrix=new Matrix4();
    lamps.getMatrixAt(3*index,matrix);
    const x=matrix.elements[12], z=matrix.elements[14];
    assert.ok(rails.every(v=>Math.hypot(v.x-x,v.z-z)>1.1));
    for(const lap of [0,1,2]) {
      for(const [travel,aspect] of [[-.3,2],[.1,0],[6.2,1],[11.7,2]]){
        const seconds=(post+lap+travel/length)*forestLapSeconds-55.55;
        assert.equal(signalAspect(seconds,post,length),aspect);
        update(seconds);
        const version=lamps.instanceColor.version;
        update(seconds);
        assert.equal(lamps.instanceColor.version,version);
        for(let i=0;i<3;i++) {
          const c=new Color();
          lamps.getColorAt(index*3+i,c);
          assert.equal(Math.max(c.r,c.g,c.b)>.3,i===aspect);
        }
      }
    }
  }
});
