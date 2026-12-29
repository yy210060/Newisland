import test from 'node:test';
import assert from 'node:assert/strict';
import { campusBed, campusApproach } from '../src/campus-approach.js';
import { campusStudents } from '../src/campus-life.js';
import { districtPlots, layoutConstraints, publicPlotFits } from '../src/district-layout.js';
import { buildCityBeautification, urbanPlots } from '../src/city-beautification.js';
import { gatePiers } from '../src/entrances.js';
import { groundById } from '../src/islands.js';
import { entranceLine, terraces, treadHeight } from '../src/terraces.js';
import { extras } from '../src/scene-routine.js';
import { additions, activity, prepareActivity } from '../src/scene-activities.js';

const island=groundById.get('soochow');
const { local:[x,z],size:[w,d] }=campusBed;

test('the wayfinding planter clears public paths, street furniture and working marks',()=>{
  const layout=layoutConstraints(island);
  layout.boxes.push(districtPlots.soochow,...[...urbanPlots.soochow,...gatePiers].map(p=>[...p.local,...p.size]));
  assert.ok(publicPlotFits(island,[x,z,w,d],layout));
  const labels=campusApproach({part(){},lamp(){}});
  assert.deepEqual(labels.map(label=>label.text[0]),['人權學程','無障礙坡道']);
  for(const actor of [...extras,...additions].filter(a=>a.island==='soochow')){
    const path=prepareActivity(actor)?.path??actor.points;
    for(const [i,[px,pz]] of path.entries()){
      const [ax,az]=path[i-1]??path[i];
      for(let k=0;k<=10;k++){
        const dx=Math.abs(px+(ax-px)*k/10-x)-w/2;
        const dz=Math.abs(pz+(az-pz)*k/10-z)-d/2;
        assert.ok(Math.hypot(Math.max(0,dx),Math.max(0,dz))>.37,actor.id);
      }
    }
  }
});

test('the approach from the south walk has a clear view of both direction signs',()=>{
  const kit={part(){},lamp(){}};
  const signs=campusApproach(kit);
  const lowest=Math.min(...signs.map(sign=>sign.y-sign.height/2));
  let count=0;
  buildCityBeautification({...kit,part(shape,px,py,pz,width,height){
    if(pz<z || Math.abs(px-x)>(w+width)/2)return;
    count++;
    assert.ok(py+height/2<lowest,shape);
  }},island);
  assert.ok(count>0);
});

test('classmates meet only between classes and the moving student follows every tread outside the two resident lanes',()=>{
  const pair=campusStudents.map(a=>{
    const job=prepareActivity(a);
    return (t,hour=8,rain=false,still=false)=>activity(a,job,t,still,null,{hour,rain});
  });
  for(const at of pair){
    for(const hour of [6,10,15,20])assert.ok(at(0,hour).hidden);
    for(const hour of [8,12,17])assert.ok(!at(0,hour).hidden);
    assert.ok(at(4,8,true).hidden);
    assert.deepEqual(at(0,8,false,true),at(15,8,false,true));
  }
  const levels=new Set(),t=terraces.campus;
  const routes=[false,true].flatMap(ramp=>entranceLine(t,ramp));
  let previous;
  for(let frame=0;frame<=32*30;frame++){
    const [a,b]=pair.map(at=>at(frame/30));
    assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.74);
    assert.ok(a.x>t.x-t.width/2+.4);
    assert.ok(Math.abs(a.y-treadHeight(t,a.z))<.045);
    if(previous)assert.ok(Math.abs(a.y-previous.y)<.038);
    if(Math.abs(a.y-treadHeight(t,a.z))<1e-5)levels.add(a.y);
    for(const [px,,pz] of routes)assert.ok(Math.hypot(a.x-px,a.z-pz)>.74);
    previous=a;
  }
  assert.equal(levels.size,t.steps+1);
});
