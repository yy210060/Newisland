import assert from 'node:assert/strict';
import test from 'node:test';
import {animals,residents} from '../src/citizens.js';
import {createWalkers} from '../src/walkers.js';
import {petCorner,travelMiniatures,workbench} from '../src/home-studio.js';
import {meetings} from '../src/neighbourhood.js';
import {residentPhase} from '../src/life-data.js';
import {residentDay,residentOffset} from '../src/travel-schedule.js';

function record(){
  const parts=[];
  for(const key of ['round','soft','box','detail','leaf'])parts[key]=(...args)=>parts.push([key,...args]);
  return parts;
}

test('all personal workbenches and the cat tower keep the central aisle and pet path clear',()=>{
  const schemes=new Set();
  for(const p of residents){
    const pieces=record();
    workbench(pieces,p,'tint');
    assert.ok(pieces.length>=8,p.id);
    for(const [shape,x,y,z,w,h,d] of pieces){
      const depth=shape==='round'?w:d;
      assert.ok(x-w/2>3.6 && x+w/2<5.1 && z-depth/2>1.7 && z+depth/2<2.65,p.id);
      assert.ok(y-h/2>=.893,p.id);
    }
    schemes.add(JSON.stringify(pieces));
  }
  assert.ok(schemes.size>=8);
  const cat=record(),dog=record();
  petCorner(cat,'cat','tint','wood');
  petCorner(dog,'dog','tint','wood');
  assert.ok(cat.some(([,x,y])=>x< -4.5&&y>1.4));
  assert.ok(dog.every(([,x,y])=>y<.4));
  for(const [shape,x,y,z,w,h,d] of cat){
    if(y-h/2>.78)continue;
    assert.ok(x+w/2< -4.3 || z-(shape==='round'?w:d)/2>2.3);
  }
});

test('only observed trips produce shelf mementos and repeat visits never stack them',()=>{
  const parts=record();
  travelMiniatures(parts,[{kind:'ride'},{kind:'visit'}]);
  assert.equal(parts.length,0);
  travelMiniatures(parts,[{kind:'excursion',site:'qixing'},{kind:'excursion',site:'qixing'},{kind:'excursion',site:'tashan'}]);
  assert.equal(parts.filter(([,x,y])=>y<1.42).length,2);
});

test('neighbours in both pairs dine on alternating breaks and return before the next booking',()=>{
  const people=residents.slice(20,23),epoch=Date.UTC(2026,11,2);
  const hosts=new Set();
  for(let t=0;t<8*residentDay;t+=1000){
    const states=new Map(people.map((p,i)=>[p.id,residentPhase(p,i+20,epoch,epoch+t,epoch)]));
    const active=meetings(states,epoch+t,false);
    if(!active.size)continue;
    for(const [id,step] of active){
      assert.equal(states.get(id).phase,'sleep');
      if(step.action!=='meal'||step.sit<1)continue;
      assert.equal(active.get(step.partner.id)?.partner.id,id);
      hosts.add(step.host.id);
    }
  }
  assert.deepEqual(hosts,new Set(people.slice(0,2).map(p=>p.id)));
});

test('linked pets remain home during the shuttle journey and cannot follow it into the air',()=>{
  const walkers=createWalkers({});
  const base=Date.parse('2026-12-28T18:00:00+08:00');
  const start=base+(Math.floor(base/residentDay)%2)*residentDay;
  const epoch=start+residentOffset(3)-residentDay*5;
  const states=residents.slice(3,5).map((p,i)=>residentPhase(p,i+3,epoch,start));
  const pet=animals.find(p=>p.kind==='cat'),id=states[0].id;
  walkers.setLife({epoch,states});
  walkers.setCompanions([{id:pet.id,companion:id}]);
  assert.equal(walkers.companionKind(id),'cat');
  walkers.update(11,start+11000);
  assert.equal(walkers.mode(id),'air-taxi');
  assert.equal(walkers.targets.find(t=>t.person===pet).hidden,true);
  walkers.setCompanions([]);
  assert.equal(walkers.companionKind(id),undefined);
});
