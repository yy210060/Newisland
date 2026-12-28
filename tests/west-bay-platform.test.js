import test from 'node:test';
import assert from 'node:assert/strict';
import {Color,Matrix4,Vector3} from 'three';
import {westPosition} from '../src/west-bay-position.js';
import {bayIndication,platformCounter,platformLights} from '../src/west-bay-platform.js';
import {calls,westPeriod} from '../src/west-bay-service.js';
import {deckY,halfWidth,stops} from '../src/west-bay.js';
import {westPassengers,westItinerary} from '../src/west-bay-passengers.js';
import {westBayCenter} from '../src/west-bay-center.js';
import {westTimetable} from '../src/west-bay-timetable.js';

test('B1 platform counts include boarding until the threshold and only one passenger per replacement',()=>{
  const count=platformCounter();
  for(const period of [0,2*westPeriod,-2*westPeriod,2000*westPeriod]){
    for(const actor of westPassengers){
      const route=westItinerary(actor,actor.depart+period);
      if(!Number.isFinite(route.busDeparture))continue;
      const ride=route.steps.find(s=>s.type==='ride');
      const waiting=route.steps.find(s=>s.type==='wait');
      const middle=(waiting.start+waiting.end)/2;
      assert.equal(count(middle).waiting[actor.from],1);
      assert.equal(count(ride.start-.001).waiting[actor.from],1);
      assert.equal(count(ride.start).waiting[actor.from],0);
      assert.equal(count(ride.start).onboard,count(ride.start-.001).onboard+1);
      assert.deepEqual(count(middle,new Map([['replacement',{route}]])),count(middle));
    }
  }
  // A resident joining late does not leave the regular commuter waiting.
  const actor=westPassengers[3];
  const route=westItinerary({...actor,speed:2.2},36);
  const journeys=new Map([['replacement',{route}]]);
  assert.equal(count(37).waiting[2],1);
  assert.equal(count(37,journeys).waiting[2],0);
  assert.equal(count(50,journeys).waiting[2],1);
});

test('every B1 berth marks approaching, fully open and closing doors without flashing',()=>{
  const {mesh,update}=platformLights();
  const matrix=new Matrix4(),point=new Vector3(),color=new Color();
  assert.equal(mesh.count,8*stops.length);
  for(let i=0;i<mesh.count;i++){
    const stop=Math.floor(i/8),{x,z}=stops[stop];
    mesh.getMatrixAt(i,matrix);
    point.setFromMatrixPosition(matrix);
    assert.ok(Math.abs((stop===1?point.z-z:point.x-x)-halfWidth-.048)<1e-5);
    assert.ok(point.y>deckY && point.y<deckY+.01);
  }
  for(const {stop,arrive,leave} of calls){
    for(const [second,indication,lit] of [[arrive-7,'away',0],[arrive-5,'arriving',4],[arrive+.3,'opening',4],
      [arrive+1,'open',8],[leave-.5,'closing',2]]){
      const state=westPosition(second);
      assert.equal(bayIndication(state),indication);
      update(state,false);
      const version=mesh.instanceColor.version;
      update(westPosition(second+.1),false);
      assert.equal(mesh.instanceColor.version,version);
      let bright=0;
      for(let i=0;i<mesh.count;i++){
        mesh.getColorAt(i,color);
        if(color.getHexString()!=='51636a'){
          assert.equal(Math.floor(i/8),stop);
          bright++;
        }
      }
      assert.equal(bright,lit);
      update(state,true);
      mesh.getColorAt(((stop+1)%4)*8,color);
      assert.equal(color.getHexString(),'ffe8b5');
    }
  }
});

test('B1 sign, timetable, lamps and the kerb-side door read the same service state',()=>{
  const bay=westBayCenter();
  const lights=bay.vehicle.getObjectByName('west-bus-lights'),color=new Color();
  for(const {stop,arrive,leave} of calls){
    for(const [second,signal] of [[arrive-.1,null],[arrive+.35,'ffb330'],[arrive+1.1,'50ffcd'],[leave-.5,'ffb330'],[leave,null]]){
      bay.update(second,true,true);
      const state=bay.state;
      for(let i=4;i<10;i++){
        lights.getColorAt(i,color);
        const side=i<7?-1:1,centre=i===5||i===8;
        const on=side===state.side && signal && centre===(signal==='50ffcd');
        assert.equal(color.getHexString(),on?signal:'294759');
      }
    }
  }
  bay.update(42,false,false);
  assert.match(westTimetable(bay.state).current,/共學學校.*候車 1 人.*車上 1 人/);
  bay.update(54.5,false,false);
  assert.match(westTimetable(bay.state).current,/共學學校.*候車 0 人.*車上 2 人/);
  const route=westItinerary({...westPassengers[3],speed:2.2},36);
  bay.useResidentTrips(new Map([['replacement',{route}]]));
  bay.update(37,true,false);
  assert.equal(bay.state.waiting[2],0);
});
