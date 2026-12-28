import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildMountainScenery} from '../src/mountain-scenery.js';
import {ranges} from '../src/islands.js';
import {makeTerrain} from '../src/terrain.js';
import {seaLanes} from '../src/offshore.js';
import {bath} from '../src/wulai-spring.js';

test('the valley bridge joins the station and bathhouse above the gorge, clear of the moving cabin',()=>{
  const parts=[];
  const {group,ground}=buildMountainScenery({part:(...p)=>parts.push(p),lamp(){}},ranges[1]);
  const boards=parts.filter(([shape,x,y,z,,h,d])=>shape==='box'&&z===-1.98&&h===.112&&d===1.02);
  assert.equal(boards.length,40);
  const top=p=>p[2]+p[5]/2;
  for(const [i,p] of boards.entries()){
    assert.ok(top(p)>ground(p[1],p[3])+.2);
    if(i)assert.ok(Math.abs(top(p)-top(boards[i-1]))<.022);
  }
  assert.ok(Math.abs(top(boards[0])-8.49)<.011);
  assert.ok(Math.abs(top(boards.at(-1))-8.49)<.011);
  assert.ok(parts.some(p=>p[1]===bath.x&&p[3]===bath.z&&Math.abs(top(p)-bath.y)<.001));
  const cabin=group.getObjectByName('wulai-cable-car');
  for(let i=0;i<48;i++){
    cabin.userData.move(i);
    assert.ok(cabin.position.z-bath.z>2);
    assert.ok(cabin.position.z-boards[0][3]>4);
  }
  for(const id of ['wulai-plunge-pool','wulai-mist-and-steam']){
    const water=group.getObjectByName(id);
    assert.equal(water.material.uniforms.time,group.userData.waterfall.time);
    assert.equal(water.material.uniforms.night,group.userData.waterfall.night);
    assert.equal(water.material.depthWrite,false);
  }
});

test('all mountain foreshores have intertidal rocks below the walkways, outside both shipping lanes',()=>{
  let faces=0;
  for(const island of ranges){
    const g=makeTerrain(island).children[0].geometry;
    const first=g.userData.tidalStart,end=g.groups[1].start;
    assert.ok(end>first);
    faces+=(end-first)/3;
    for(let i=first;i<end;i++){
      const index=g.index.getX(i);
      const y=g.attributes.position.getY(index);
      const z=island.z+g.attributes.position.getZ(index);
      assert.ok(y<.65);
      assert.ok(seaLanes.every(lane=>Math.abs(z-lane.z)>4));
    }
  }
  assert.ok(faces<4000);
});
