import test from 'node:test';
import assert from 'node:assert/strict';
import { residents } from '../src/citizens.js';
import { meetings } from '../src/neighbourhood.js';
import { groundById } from '../src/islands.js';
import { boardwalk,deckLevel } from '../src/waterfront.js';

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
