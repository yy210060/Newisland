import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {makeCommuters} from '../src/commuters.js';
import {passengers,passengerPosition} from '../src/passengers.js';
import {westPassengers,westItinerary} from '../src/west-bay-passengers.js';
import {lap} from '../src/rail-data.js';
import {createWalkGround} from '../src/walk-ground.js';

const view={intersectsSphere:()=>false};
const ground=createWalkGround([]);

test('every railway approach veers round a stationary visitor while staying on deck',()=>{
  for(const [i,post] of passengers.entries()){
    if(!post.station || post.slot)continue;
    const mid=lap+post.station.arrival-8-post.walk*.5;
    const feet=new Vector3();
    passengerPosition(post,mid,null,feet,false);
    const visitor={feet,crowdGround:ground};
    const commuters=makeCommuters(()=>{});
    let nearest=Infinity;
    for(let f=-72;f<=72;f++){
      commuters.update(true,view,feet,mid+f/24,null,false,false,null,0,null,visitor);
      const p=commuters.contacts[i].feet;
      const distance=p.distanceTo(feet);
      if(distance<1.6)assert.ok(ground.sample(p.x,p.z,p.y),post.station.island);
      nearest=Math.min(nearest,distance);
    }
    assert.ok(nearest>=.595 && nearest<.78,post.station.island+' clearance '+nearest);
  }
});

test('queue positions, door movement, boarding and reduced motion keep the original clocks and coordinates',()=>{
  const post=passengers[0],commuters=makeCommuters(()=>{});
  const visitor={feet:post.wait,crowdGround:ground};
  const expected=new Vector3();
  for(const reduced of [false,true]){
    for(let frame=-300;frame<=60;frame++){
      const at=lap+post.station.arrival+frame/30;
      commuters.update(true,view,post.wait,at,null,reduced,false,null,0,null,visitor);
      const visible=passengerPosition(post,at,null,expected,reduced);
      const actual=commuters.contacts[0].feet;
      if(!visible)assert.ok(actual.y<0);
      else if(reduced || frame>=-240)assert.deepEqual(actual,expected);
    }
  }
});

test('West Bay walkers choose the open side before reaching the narrow edge of an approach',()=>{
  const commuters=makeCommuters(()=>{});
  for(const [i,person] of westPassengers.entries()){
    const path=westItinerary(person).steps.find(s=>s.type==='walk' && s.a.distanceTo(s.b)>6);
    if(!path)continue;
    const mid=(path.start+path.end)/2;
    const feet=path.a.clone().lerp(path.b,.5);
    const visitor={feet,crowdGround:ground};
    let nearest=Infinity;
    for(let f=-72;f<=72;f++){
      commuters.update(true,view,feet,mid+f/24,null,false,false,null,0,null,visitor);
      const p=commuters.contacts[passengers.length+i].feet;
      nearest=Math.min(nearest,p.distanceTo(feet));
    }
    assert.ok(nearest>=.595 && nearest<.78,'approach '+i+' clearance '+nearest);
  }
});
