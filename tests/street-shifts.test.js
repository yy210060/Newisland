import assert from 'node:assert/strict';
import test from 'node:test';
import { Vector3, PerspectiveCamera } from 'three';
import { streetStaff } from '../src/street-shifts.js';
import { groundById } from '../src/islands.js';
import { walkwayOpen } from '../src/routes.js';
import { terrainSampler } from '../src/terrain.js';
import { activity,prepareActivity } from '../src/scene-activities.js';
import { demoOpening } from '../src/street-stalls.js';
import { ateliers } from '../src/district-ateliers.js';
import { cityLife } from '../src/city-life.js';

const cast=streetStaff.map(a=>[a,prepareActivity(a)]);
const at=(actor,job,t,hour=12,still=false)=>activity(actor,job,t,still,null,{hour});

test('every street shift clears resident paths and stays entirely on solid ground',()=>{
  assert.ok(cast.every(([a])=>a.island!=='transitional-justice'));
  for(const [actor] of cast){
    const g=groundById.get(actor.island),height=terrainSampler(g);
    actor.points.forEach(([x,z],i)=>{
      const [bx,bz]=actor.points[i+1]??[x,z];
      for(let j=0;j<=20;j++){
        const u=x+(bx-x)*j/20,v=z+(bz-z)*j/20;
        assert.ok(walkwayOpen(g,u,v,.335),actor.id);
        assert.ok(Math.abs(height(u,v)-1.65)<.04,actor.id);
      }
    });
  }
});

test('staff hours, shared tables and classroom arrivals respect the Taipei clock',()=>{
  const here=(hour,role)=>cast.filter(([a,j])=>a.role===role&&!at(a,j,17,hour).hidden);
  assert.equal(here(6,'worker').length,1);
  assert.equal(here(13,'worker').length,0);
  assert.equal(here(17,'worker').length,1);
  assert.equal(here(6,'vendor').length,1);
  assert.equal(here(8,'vendor').length,3);
  assert.equal(here(12,'vendor').length,2);
  assert.equal(here(20,'vendor').length,0);
  assert.equal(here(8,'student').length,3);
  assert.equal(here(10,'student').length,1);
  assert.equal(here(17,'student').length,3);
  for(let t=0;t<120;t+=.2){
    const active=cast.filter(([a])=>a.island==='soochow').map(([a,j])=>at(a,j,t,8)).filter(p=>!p.hidden);
    active.forEach((p,i)=>{for(const q of active.slice(i+1))assert.ok(Math.hypot(p.x-q.x,p.z-q.z)>.68);});
  }
});

test('demonstration doors are fully open for both crossings and stop for reduced motion',()=>{
  const [a,j]=cast.find(([a])=>a.island==='disability');
  const [x,z]=ateliers.disability;
  for(let time=0;time<80;time+=.1){
    const p=at(a,j,time,12);
    if(Math.hypot(p.x-x,p.z-z+.222)<.53)assert.equal(demoOpening(12,time,false),1);
    assert.equal(demoOpening(2,time,false),0);
    assert.equal(demoOpening(12,time,true),1);
  }
});

test('rain cover and shutters follow the individual opening hours even when motion is off',()=>{
  const trade=cityLife(),lookup=name=>trade.group.getObjectByName(name);
  const show=(h,wet=false)=>trade.update((h+16)*3600000,10,true,new PerspectiveCamera(),new Vector3(),1,wet,20);
  show(9);
  const dry=lookup('market-awning-0').scale.z;
  assert.ok(lookup('market-shutter-0').scale.y<.1);
  show(9,true);
  assert.ok(lookup('market-awning-0').scale.z>dry*2);
  show(12,true);
  assert.equal(lookup('market-shutter-0').scale.y,1);
  assert.ok(lookup('market-shutter-1').scale.y<.1);
  assert.ok(lookup('market-awning-0').scale.z<.1);
  show(20);
  assert.equal(lookup('market-shutter-1').scale.y,1);
});
