import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {residents} from '../src/citizens.js';
import {residentPhase,villageOpening} from '../src/life-data.js';
import {dailyPosition} from '../src/daily-activity.js';
import {officeHours,talkAtWork} from '../src/shift-chat.js';

test('actual handovers have two speakers facing inwards, at adjacent marks on the same shift',()=>{
  const meetings=officeHours(),sites=new Set(),actors=new Set();
  const epoch=villageOpening-960000;
  for(let i=0;i<960;i++){
    const t=epoch+1920000+i*500;
    const states=new Map(residents.slice(30).map((r,j)=>[r.id,residentPhase(r,j+30,epoch,t)]));
    const active=meetings(states,t,true);
    for(const [id,chat] of active){
      const p={};talkAtWork(p,chat);
      const state=states.get(id),a=new Vector3(),b=new Vector3();
      assert.equal(dailyPosition(state,t/1000,t,{},0,a),'working');
      const peer=Array.from(active).find(([key,c])=>states.get(key).destination===state.destination&&c!==chat);
      assert(peer);
      const [key,other]=peer,q={};talkAtWork(q,other);
      assert.equal(dailyPosition(states.get(key),t/1000,t,{},0,b),'working');
      assert(Math.abs(b.distanceTo(a)-.68)<.001&&p.yaw*(b.x-a.x)>=0);
      assert(!(p.lift&&q.lift));
      if(p.lift>.4)actors.add(id);
      sites.add(state.destination);
    }
    assert.equal(meetings(states,t,false).size,0);
  }
  assert.equal(sites.size,3);assert.equal(actors.size,12);
});
