import test from 'node:test';
import assert from 'node:assert/strict';
import {nearbyContext} from '../src/context-actions.js';
import {groundById,memorialIsland} from '../src/islands.js';
import {places,placesById} from '../src/places.js';
import {stations} from '../src/rail-data.js';
import {stationAccess} from '../src/rail-geometry.js';
import {gates,stops} from '../src/west-bay.js';
import {busStops,shuttleStep} from '../src/okinawa.js';
import {scenicViews} from '../src/scenic-views.js';
import {streetTrails} from '../src/street-walk.js';

function location(place){
  const island=groundById.get(place.island);
  return {x:island.x+place.local[0],z:island.z+place.local[1]};
}
const itemIds=result=>result.items.map(i=>[i.type,i.id]);

test('platforms and bus stops only offer options for the route serving them',()=>{
  const select=nearbyContext();
  for(const station of stations){
    const result=select(stationAccess(station).platform,4);
    assert.equal(result.id,'station-'+station.island);
    assert.deepEqual(itemIds(result),[['ride','train'],['transport','rail']]);
  }
  for(const [i,stop] of stops.entries()){
    const result=select(gates[i],4);
    assert.equal(result.id,'bus-'+stop.id);
    assert.deepEqual(itemIds(result),[['ride','bus'],['transport','west-bay']]);
  }
  for(const [i,[turn,reach]] of busStops.entries()){
    const result=select(shuttleStep(turn,false,reach,-1.72),4);
    assert.equal(result.id,'shuttle-'+i);
    assert.deepEqual(itemIds(result),[['follow','shuttle'],['transport','shuttle']]);
  }
});

test('interior doors, trails and scenic shortcuts use their own destinations',()=>{
  const select=nearbyContext();
  const trails=new Set(streetTrails().map(t=>t.id));
  const results=[];
  for(const place of places.filter(p=>p.interior)){
    const result=select(location(place),4);
    assert.equal(result.id,place.id);
    assert.deepEqual(itemIds(result)[0],['interior',place.id]);
    results.push(result);
  }
  for(const [id,view] of scenicViews){
    const [x,,z]=view.center;
    const result=select({x:view.island.x+x,z:view.island.z+z},4);
    assert.equal(result.id,id);
    assert.deepEqual(itemIds(result)[0],['photo',id]);
    results.push(result);
  }
  const beach=select(location(placesById.get('beach')),4);
  assert.deepEqual(itemIds(beach),[['walk','beach'],['photo','sunset']]);
  const northHill=select(location(placesById.get('yanbaru')),4);
  assert.deepEqual(itemIds(northHill),[['photo','yanbaru'],['walk','yanbaru']]);
  for(const site of results.concat(beach,northHill)){
    assert.ok(site.items.length<=2);
    for(const {id,type} of site.items)if(type==='walk')assert.ok(trails.has(id),id);
  }
});

test('only visible residents offer actions and cannot be followed twice',()=>{
  const select=nearbyContext(),point={x:20,z:60};
  const resident={person:{id:'resident-01',kind:'resident'},point};
  const staff={person:{id:'extra',kind:'staff'},point};
  const hidden={...resident,hidden:true};
  assert.equal(select(point,5,[hidden,staff]),null);
  assert.equal(select(point,4,[resident]),null);
  assert.deepEqual(select(point,5,[resident]).items.map(i=>i.type),['follow','person']);
  assert.deepEqual(select(point,3,[resident],'resident-01').items.map(i=>i.type),['person']);
  assert.equal(select(point,5,[hidden],'resident-01'),null);
  assert.equal(select(point,5,[resident],'shuttle'),null);
});

test('explicit framing expires on manual pan, zoom out or leaving the map',()=>{
  const select=nearbyContext();
  const school=location(placesById.get('school'));
  const offset={x:school.x+8,z:school.z};
  for(const after of [null,{x:offset.x+3,z:offset.z},offset]){
    assert.equal(select(offset,2,[],null,'school').id,'school');
    assert.equal(select({...offset,x:offset.x+.25},2).id,'school');
    assert.equal(select(after,after===offset?1:2),null);
    assert.equal(select(offset,2),null);
  }
  assert.equal(select(school,1),null);
  assert.equal(select(school,3).id,'school');
  assert.equal(select(school,2.7).id,'school');
  assert.equal(select(school,2.4),null);
});

test('the memorial stays quiet even during a resident follow or stale selection',()=>{
  const select=nearbyContext();
  const near={x:memorialIsland.x+memorialIsland.radius+1,z:memorialIsland.z};
  const targets=[{point:near,person:{id:'resident-01',kind:'resident'}}];
  assert.equal(select(near,5,targets,'resident-01','school'),null);
  assert.equal(select(memorialIsland,5),null);
});
