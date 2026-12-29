import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,HemisphereLight,Vector3} from 'three';
import {createWalkLighting} from '../src/walk-lighting.js';
import {createWalkRooms,walkRooms} from '../src/walk-rooms.js';
import {createCampusHall} from '../src/walk-campus.js';
import {groundById} from '../src/islands.js';
import {atmosphere,windowHorizon,windowZenith} from '../src/atmosphere.js';
import {skyState} from '../src/sky-clock.js';
import {showPavementDetails,pavementRain} from '../src/streets.js';

const noon=atmosphere(skyState(Date.parse('2026-12-20T04:00Z')));
const dusk=atmosphere(skyState(Date.parse('2026-12-20T09:51Z')));
const night=atmosphere(skyState(Date.parse('2026-12-20T15:00Z')));
function lens(rooms,hall={}){
  const light=createWalkLighting(rooms,hall);
  const hemi=new HemisphereLight('#dee9ff','#7e7f8d',1.35);
  const renderer={toneMappingExposure:1.08};
  const walker={feet:new Vector3(),area:'housing'};
  const values=()=>[renderer.toneMappingExposure,hemi.intensity,...hemi.color,...hemi.groundColor,
    ...windowHorizon.value,...windowZenith.value];
  function draw(air,wet=0,still=false,dt=1/60,check=()=>{}){
    const before=values();
    try{
      light.begin(renderer,hemi,air,wet,walker,dt,still);
      check();
      return renderer.toneMappingExposure;
    }finally{
      light.end();
      assert.deepEqual(values(),before);
    }
  }
  return {draw,walker};
}

test('eye adapts at the same pace on mobile and desktop, with direct reduced-motion and teleport transitions',()=>{
  function step(fps){
    let shade=0;
    const {draw,walker}=lens({tight:()=>shade});
    const base=draw(noon);
    assert.equal(base,1.08);
    shade=1;
    const samples=Array.from({length:fps/2},()=>draw(noon,0,false,1/fps));
    assert.ok(samples.every((n,i)=>n>(samples[i-1]??base)));
    const final=draw(noon,0,true);
    assert.ok(final>samples.at(-1)&&final/base<1.14);
    shade=0;
    assert.ok(draw(noon)<final);
    walker.feet.x+=15;
    assert.equal(draw(noon),base);
    return samples.at(-1);
  }
  assert.ok(Math.abs(step(30)-step(90))<1e-10);
});

test('dusk reflects in the existing rain film until runoff drains; never amplifies wet highlights',()=>{
  const {draw}=lens({tight:()=>0});
  const now=Date.now();
  const base=draw(dusk);
  const horizon=windowHorizon.value.clone();
  showPavementDetails(1,false,{...dusk,wet:true,rainRate:.2},now);
  const wet=showPavementDetails(1,false,dusk,now+40000);
  const ripples=pavementRain.value.clone();
  assert.ok(wet>0&&wet<1);
  const dimmed=draw(dusk,wet,false,1/60,()=>{
    assert.ok(windowHorizon.value.b<horizon.b);
    assert.ok(windowHorizon.value.r>horizon.r);
    assert.ok(pavementRain.value.equals(ripples));
  });
  assert.ok(dimmed<base && dimmed>.90*base);
  const dry=showPavementDetails(1,false,dusk,now+121000);
  assert.equal(draw(dusk,dry),base);
  assert.throws(()=>draw(dusk,1,false,.02,()=>{throw Error('failed capture');}),/failed capture/);
});

function exterior(area,id){
  const map=new Group(),district=new Group(),building=new Group();
  district.userData.area=area;
  building.userData={exterior:id,place:id};
  map.add(district);district.add(building);
  return map;
}

function checkLamp(shell,draw){
  const light=shell.children.find(o=>o.isPointLight);
  const values=()=>[...light.position,...light.color,light.distance,light.intensity,light.visible,shell.children.length];
  const before=values();
  draw(night,.66,true,.02,()=>{
    assert.ok(light.position.y<shell.userData.floorHeight+1.85);
    assert.ok(light.intensity>0&&light.intensity<6);
    assert.ok(light.distance<8);
    assert.equal(shell.children.filter(o=>o.isPointLight).length,1);
  });
  assert.deepEqual(values(),before);
  light.visible=false;
  const day=values();
  draw(noon,0,true,.02,()=>assert.deepEqual(values(),day));
}

test('every doorway borrows its own night fixture without adding a light or persisting changes',()=>{
  for(const {place,landing} of walkRooms){
    const rooms=createWalkRooms(exterior(place.island,place.id),{});
    const {draw,walker}=lens(rooms);
    walker.feet.copy(landing);walker.area=landing.area;
    rooms.update(walker.feet,walker.area,true);
    assert.equal(rooms.place.id,place.id);
    checkLamp(rooms.shell,draw);
    rooms.dispose();
  }
  const land=groundById.get('soochow');
  const hall=createCampusHall(exterior(land.id,'campus'),{});
  const {draw,walker}=lens({tight:()=>0},hall);
  walker.feet.set(land.x,2.09,land.z);walker.area=land.id;
  assert.equal(hall.update(walker.feet,true),'inside');
  checkLamp(hall.hall.children[0],draw);
  hall.dispose();
});
