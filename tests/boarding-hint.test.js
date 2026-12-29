import test from 'node:test';
import assert from 'node:assert/strict';
import {boardingHint} from '../src/walk-ticket.js';
import {walkStops} from '../src/walk-stops.js';
import {journey} from '../src/walk-ride.js';

test('the preview uses the booked door, including both directions at the same stop',()=>{
  for(const a of walkStops)for(const b of walkStops){
    if(a===b||a.kind!==b.kind)continue;
    for(let t=0;t<325;t+=2.31){
      const plan=journey(a,b.index,t);
      const eta=boardingHint(a,b.index,t,false,false);
      assert.equal(eta,plan.state.phase==='boarding'?'可上車':plan.state.remaining+' 秒後上車');
      assert.equal(boardingHint(a,b.index,t,true,true),'Direct ride');
    }
  }
});
