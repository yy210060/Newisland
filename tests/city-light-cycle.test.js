import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color, Group} from 'three';
import {nightBatch, windowSchedule} from '../src/night-lighting.js';
import {createWeatherLight, cloudDrift} from '../src/weather-light.js';
import {skyState} from '../src/sky-clock.js';
import {atmosphere} from '../src/atmosphere.js';
import {groundById} from '../src/islands.js';
import {memorialId} from '../src/memorial.js';

const at = time => Date.parse('2027-01-02T'+time+'+08:00');
const minutes = time => Math.floor(at(time)/60000);

function facade(root, exterior, units, area='okinawa'){
  const group=new Group();
  group.userData={area,exterior};
  root.add(group);
  const lights=nightBatch(Array.from({length:15},(_,x)=>({x,y:1,z:0,w:.4,h:.6,d:.02})));
  group.add(lights);
  lights.userData.windowPanes=Array.from({length:14},(_,i)=>i);
  lights.userData.units=units;
  return lights;
}
function levels(batch) {
  const color=new Color();
  return Array.from({length:batch.count},(_,i)=>{
    batch.getColorAt(i,color);
    return color.r;
  });
}

test('closing lights follow Taipei shop hours, preserving the grocer, safety lamps and memorial',()=>{
  const root=new Group();
  const grocery=facade(root,'village-store');
  const shop=facade(root,'souvenir-shop');
  const archive=facade(root,undefined,undefined,memorialId);
  const unmodified=levels(archive);
  const schedule=windowSchedule(root);
  const lit=()=>levels(shop).slice(0,-1).filter(red=>red>.46).length;
  schedule(0,null,minutes('18:30'));
  const open=lit();
  assert.ok(open>=7);
  schedule(0,null,minutes('19:24'));
  assert.ok(lit()>0 && lit()<open);
  schedule(0,null,minutes('23:01'));
  assert.equal(lit(),0);
  assert.ok(levels(grocery).every(red=>red>.8));
  assert.deepEqual(levels(archive),unmodified);
  assert.equal(levels(shop).at(-1),unmodified.at(-1));
  const version=shop.instanceColor.version;
  schedule(0,null,minutes('23:01'));
  assert.equal(shop.instanceColor.version,version);
});

test('home lights stagger before life data arrives and respect actual occupancy afterwards',()=>{
  const root=new Group(), units=Array.from({length:14},(_,i)=>1+i%5);
  const apartment=facade(root,'villa',units);
  const tenants=Array.from({length:5},(_,i)=>({home:'villa',room:i+1,floor:0,id:i}));
  const tick=windowSchedule(root,tenants);
  const isLit=()=>levels(apartment).slice(0,-1).map(c=>c>.44);
  const late=minutes('22:25');
  tick(late);
  const twilight=isLit();
  assert.ok(twilight.includes(false)&&twilight.includes(true));
  assert.ok(twilight.every((light,i)=>light===twilight[i%5]));
  tick(minutes('01:45'));
  assert.ok(!isLit().includes(true));
  tick(minutes('01:45'),id=>id===0?'read':'sleep');
  assert.ok(isLit().every((light,i)=>light===(i%5===0)));
});

function expose(light, time, rain=0, preview=false){
  const now=at(time), weather={rain,cloud:32,wind:12,windDirection:130};
  const state=skyState(now,weather);
  const air=atmosphere(state,weather);
  light.sky(now,state,air,weather,preview);
  return air;
}

test('the rose horizon blends through sunset and morning mist leaves at noon',()=>{
  const light=createWeatherLight();
  expose(light,'06:12');
  assert.ok(cloudDrift.value.w>.1);
  expose(light,'12:00');
  assert.equal(cloudDrift.value.w,0);
  const before=expose(light,'17:59:59').horizon;
  const after=expose(light,'18:00:00').horizon;
  for (const channel of ['r','g','b']) assert.ok(Math.abs(before[channel]-after[channel])<.003);
});

test('gutter beads taper off after rain, pause in previews and stay within the handset budget',()=>{
  const light=createWeatherLight(()=>1);
  const campus=groundById.get('soochow');
  const frame=(time,still=false,close=true,target=campus)=>{
    light.frame(time,still,close,target,true);
    return light.group.getObjectByName('after-rain-eaves');
  };
  expose(light,'14:30',8,true);
  expose(light,'14:30');
  assert.equal(frame(1),undefined);
  expose(light,'14:31',8);
  assert.equal(frame(2),undefined);
  expose(light,'14:32');
  const drops=frame(3);
  assert.ok(drops.visible && drops.count<=8);
  assert.ok(drops.instanceMatrix.array.every(Number.isFinite));
  const first=drops.instanceMatrix.array.slice();
  frame(4);
  assert.notDeepEqual(drops.instanceMatrix.array,first);
  assert.ok(!frame(5,true).visible);
  assert.ok(!frame(6,false,false).visible);
  assert.ok(!frame(7,false,true,groundById.get(memorialId)).visible);
  expose(light,'14:32',0,true);
  assert.ok(!frame(8).visible);
  expose(light,'14:32');
  assert.ok(frame(9).visible);
  assert.ok(!frame(95).visible);
});
