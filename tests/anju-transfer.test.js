import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {bridgePath,housingTransfer} from '../src/bridges.js';
import {layoutConstraints} from '../src/district-layout.js';
import {groundById} from '../src/islands.js';
import {passengers,passengerPosition} from '../src/passengers.js';
import {lap,stations} from '../src/rail-data.js';
import {stationAccess} from '../src/rail-geometry.js';
import {footPath,islandFootways,pathDistance,railItinerary} from '../src/routes.js';

const station=stations.find(stop=>stop.island==='housing');
const {shore,landing,platform}=stationAccess(station);
const [westBase,west,east,eastBase]=bridgePath('housing','housing-services-island');
const {joint,path}=housingTransfer;
const stop='station-housing';
const deck='housing:housing-services-island:';

test('Haven Station connects to either lift only by the Guandu Bridge junction',()=>{
  assert.ok(path[0].equals(platform) && path[1].equals(landing));
  assert.deepEqual(footPath(deck+1,deck+2),[west,joint,east]);
  for(const [to,top,base] of [['housing:1',west,westBase],['villa',east,eastBase],['villa-east',east,eastBase]]){
    const steps=[...path,top,base];
    for(const ramp of [false,true]){
      assert.deepEqual(footPath(stop,to,true,ramp).slice(0,steps.length),steps);
      assert.deepEqual(footPath(to,stop,true,ramp).slice(-steps.length).reverse(),steps);
    }
  }
  assert.deepEqual(footPath(stop,'bank-housing'),[]);
  assert.ok(!islandFootways('housing').flat().some(p=>p.equals(shore)));
  const island=groundById.get('housing');
  assert.ok(!layoutConstraints(island).boxes.some(([x,z])=>
    Math.hypot(x+island.x-shore.x,z+island.z-shore.z)<.01));
});

test('both residential buildings use the ordinary route graph to and from the platform',()=>{
  for(const home of ['villa','villa-east']){
    for(const [from,destination,key] of [[home,'campus','out'],['campus',home,'back']]){
      let leg;
      for(let t=0;t<lap;t+=2){
        const trip=railItinerary({from,destination,startsAt:t*1000,endsAt:(t+200)*1000},0);
        if(trip?.[key].station===station){leg=trip[key];break;}
      }
      assert.ok(leg,from+' to '+destination);
      assert.equal(leg.path,key==='out'?footPath(home,stop):footPath(stop,home));
    }
  }
});

test('passengers from both lifts follow the kerb and bend at walking speed, across lap boundaries',()=>{
  const posts=passengers.filter(p=>p.station===station);
  assert.equal(posts.length,2);
  for(const post of posts){
    const approach=[post.slot?east:west,...path.slice(1).reverse()];
    const travel=pathDistance(approach)/1.17;
    for(const cycle of [-lap,0,lap]){
      const arrival=cycle+station.arrival-8+post.slot*2.25;
      const point=new Vector3();
      let time=arrival-travel;
      assert.ok(!passengerPosition(post,time-.01,null,point));
      for(let i=1;i<approach.length;i++){
        const a=approach[i-1],b=approach[i],duration=a.distanceTo(b)/1.17;
        for(const fraction of [.01,.5,1]){
          assert.ok(passengerPosition(post,time+duration*fraction,null,point));
          assert.ok(point.distanceTo(a.clone().lerp(b,fraction))<1e-7);
        }
        time+=duration;
      }
      assert.ok(passengerPosition(post,arrival+2.6,null,point));
      assert.ok(point.equals(post.wait));
      assert.ok(passengerPosition(post,arrival-2,null,point,true));
      assert.ok(point.equals(post.wait));
    }
  }
});
