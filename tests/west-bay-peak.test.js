import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {westPassengerSchedule,westPassengerPosition} from '../src/west-bay-passengers.js';
import {platformCounter} from '../src/west-bay-platform.js';
import {westPosition} from '../src/west-bay-position.js';

test('West Bay keeps one night rider, two daytime riders and a three-person peak queue in both directions',()=>{
  const service=westPassengerSchedule(),count=platformCounter();
  for(const [hour,riders] of [[0,3],[4,2],[9,3],[15,1]]){
    const epoch=Date.UTC(2026,11,28,hour);
    for(const time of [0,196]){
      service.update(time,epoch);
      const visible=service.plans.filter(p=>p.steps.some(s=>s.type==='wait' && s.stop===1 && time>=s.start && time<s.end));
      assert.equal(visible.length,riders);
      assert.equal(count(time,null,epoch).waiting[1],riders);
      for(const [i,rider] of visible.entries()){
        const ride=rider.steps.find(s=>s.type==='ride');
        assert.equal(count(ride.start,null,epoch).waiting[1],riders-i-1);
        assert.equal(westPassengerPosition(rider,ride.start,new Vector3()),undefined);
        for(const step of rider.steps){
          assert.ok(step.end>step.start);
          if(step.type==='board'||step.type==='alight'){
            assert.equal(westPosition(step.start).door,1);
            assert.equal(westPosition(step.end).door,1);
          }
        }
      }
    }
  }
});

test('peak queues clear both doorways and the incoming wheelchair user without jumping at a schedule change',()=>{
  const service=westPassengerSchedule(),positions=Array.from({length:10},()=>new Vector3());
  const epoch=Date.UTC(2026,11,28,0,55);
  for(let i=-23*30;i<=270*30;i++){
    const time=i/30;
    service.update(time,epoch);
    const active=service.plans.map((p,index)=>westPassengerPosition(p,time,positions[index]));
    for(let j=0;j<active.length;j++)for(let k=0;k<j;k++){
      if(active[j]&&active[k])assert.ok(positions[j].distanceTo(positions[k])>.64,'collision at '+time);
    }
  }
  const close=Date.UTC(2026,11,28,0,59,50);
  service.update(0,close);
  const rider=service.plans.at(-1);
  service.update(17,close);
  assert.equal(service.plans.at(-1),rider);
  assert.equal(rider.entered,6);
});
