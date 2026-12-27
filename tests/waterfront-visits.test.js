import test from 'node:test';
import assert from 'node:assert/strict';
import { animals,residents } from '../src/citizens.js';
import { Vector3 } from 'three';
import { createWalkers } from '../src/walkers.js';
import { meetings } from '../src/neighbourhood.js';
import { groundById } from '../src/islands.js';
import { boardwalk,deckLevel,makeBoardwalk } from '../src/waterfront.js';

test('neighbours use the promenade, sit at separate places, and return before work',()=>{
  const a=residents.find(p=>p.home==='villa-east'&&p.room===4);
  const b=residents[residents.indexOf(a)+1];
  const states=new Map([a,b].map((p,i)=>[p.id,{...p,phase:'sleep',startsAt:-i*600,endsAt:83500}]));
  const g=groundById.get('housing-services-island');
  const deck=boardwalk(g);
  for(const [p,t] of [[a,-.106],[b,.106]]){
    let prev,frames=0;
    for(let ms=24000;ms<76000;ms+=50){
      const s=meetings(states,ms,ms>35000).get(p.id);
      if(prev)assert.ok(prev.distanceTo(s.point)<.24);
      prev=s.point;
      if(s.action==='read'){
        frames++;
        const [x,z]=deck.at(t,.28);
        assert.ok(Math.hypot(s.point.x-g.x-x,s.point.z-g.z-z,s.point.y-deckLevel)<.001);
      }
    }
    assert.ok(frames>=80);
    assert.equal(meetings(states,76000,false).size,0);
  }
});

test('changing weather keeps readers on the quay, closes umbrellas under the canopy and keeps their pet in the aisle',()=>{
  const a=residents.find(p=>p.home==='villa-east'&&p.room===4), b=residents[residents.indexOf(a)+1];
  const states=[a,b].map((p,i)=>({...p,phase:'sleep',startsAt:-i*600,endsAt:83500}));
  const g=groundById.get('housing-services-island'), deck=makeBoardwalk(g,{part(){},lamp(){}});
  const roof=deck.getObjectByName('海堤閱讀雨棚');
  const w=createWalkers({}), pet=animals[0];
  w.setLife({states});
  w.setCompanions([{id:pet.id,companion:a.id}]);
  const umbrellaName='umbrella-'+w.targets.findIndex(t=>t.person===a);
  const petTarget=w.targets.find(t=>t.person===pet);
  let last,under=0,outside=0;
  for(let t=33500;t<=66600;t+=100){
    const rain=t>=35000&&t<59000;
    w.setRain(rain);
    w.update(t/1000,t);
    const s=w.social(a.id);
    assert.equal(!!w.group.getObjectByName(umbrellaName)?.visible,rain&&!s.shelter);
    assert.ok(w.lookup(a.id).equals(meetings(new Map(states.map(s=>[s.id,s])),t,!rain).get(a.id).point));
    const point=w.lookup(pet.id);
    if(last)assert.ok(last.distanceTo(point)<.10);
    last=point.clone();
    assert.ok(!petTarget.hidden);
    if(s.action==='read') {
      for(const p of [a,b]) {
        const {x,y,z}=w.lookup(p.id);
        const local=roof.worldToLocal(new Vector3(x-g.x,y,z-g.z));
        assert.ok(Math.abs(local.x)<.73 && Math.abs(local.z)<.36 && local.y< -2);
      }
      assert.ok(s.point.distanceTo(point)>.65);
      under++;
    }
    if(!s.shelter&&rain)outside++;
  }
  assert.ok(under>40 && outside>90);
});
