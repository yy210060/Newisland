import test from 'node:test';
import assert from 'node:assert/strict';
import {residents} from '../src/citizens.js';
import {createWalkers} from '../src/walkers.js';
import {residentPhase} from '../src/life-data.js';
import {residentDay,residentOffset} from '../src/travel-schedule.js';
import {mountainVisits} from '../src/ridge-trips.js';
import {memorialIsland} from '../src/islands.js';
import {residentObservation} from '../src/resident-observation.js';
import {createJournal} from '../src/resident-journal.js';
import {journalCards} from '../src/interior-journal.js';
import {journalMarkup} from '../src/journal-view.js';
import {makeTranslator} from '../src/translator.js';
import ui from '../src/english-ui.json' with {type:'json'};

const translate=makeTranslator(ui);
function booking(start,index){
  const epoch=start+residentOffset(index)-residentDay*5;
  const people=residents.slice(index,index+2);
  const states=people.map((p,i)=>residentPhase(p,index+i,epoch,start));
  return {epoch,people,states,map:new Map(states.map(s=>[s.id,s]))};
}

test('neighbours travel in shared time, off the memorial, with no visible passengers or premature postcard',()=>{
  const journal=createJournal();
  const hour=3600000;
  const walkers=createWalkers({});
  for(const [i,time,destination] of [[3,6,'tashan'],[3,18,'qixing'],[12,18,'qixing']]){
    const base=Date.parse('2026-12-28T00:00:00+08:00')+time*hour;
    const departure=base+((Math.floor(base/residentDay)+(i===3?0:1))%2)*residentDay;
    const {epoch,people,states,map}=booking(departure,i);
    const [a,b]=people;
    const prior=structuredClone(states);
    walkers.setLife({states,epoch});
    let entries=0;
    for(let ms=0;ms<56000;ms+=250){
      const at=departure+ms,meetings=new Map();
      mountainVisits(meetings,map,at);
      const h=meetings.get(a.id),g=meetings.get(b.id);
      assert.equal(h.excursion,destination);
      assert.equal(h.partner,b);
      assert.equal(g.partner,a);
      assert.doesNotMatch(translate(h.label),/\p{Script=Han}/u);
      assert.equal(h.shuttle,g.shuttle);
      if(h.shuttle){
        const p=h.shuttle.position;
        assert.ok(Math.hypot(p.x-memorialIsland.x,p.z-memorialIsland.z)>memorialIsland.radius+20);
        if(h.arrived)assert.ok(h.point.distanceTo(g.point)>.68);
      }
      const e=residentObservation(a,states[0],at,null,h);
      if(!h.arrived)assert.equal(e,null);
      if(journal.note(a.id,e,at))entries++;
      if(ms%4000===0){
        walkers.update(ms/1000,at);
        for(const p of people){
          const target=walkers.targets.find(t=>t.person===p);
          assert.equal(target.hidden,!!h.onboard);
          assert.ok(walkers.lookup(p.id).equals(meetings.get(p.id).point));
        }
      }
    }
    assert.equal(entries,1);
    const ended=new Map();
    mountainVisits(ended,map,departure+56000);
    assert.equal(ended.size,0);
    assert.deepEqual(states,prior);
    map.get(a.id).endsAt=departure+54000;
    mountainVisits(ended,map,departure+22000);
    assert.equal(ended.size,0);
  }
  const records=journal.read('resident-04');
  assert.deepEqual(journalCards(records).map(c=>c.site),['qixing','tashan']);
  const text=journalMarkup(records,p=>p.id,new Intl.DateTimeFormat('en'),translate);
  assert.match(text,/Tea in Jiufen/);
  assert.match(text,/Alishan viewing deck/);
  assert.doesNotMatch(text,/\p{Script=Han}/u);
  assert.equal(journal.note('resident-04',{kind:'excursion',token:10,site:'other',friend:'resident-05'},100),false);
});

test('camera follows both neighbours through lift and landing in both directions without a jump',()=>{
  for(const [i,time] of [[3,6],[3,18],[12,18]]){
    const base=Date.parse('2026-12-28T00:00:00+08:00')+time*3600000;
    const start=base+((Math.floor(base/residentDay)+(i===3?0:1))%2)*residentDay;
    const {map,people}=booking(start,i);
    const focus=(ms,p)=>{
      const active=new Map();
      mountainVisits(active,map,start+ms);
      const m=active.get(p.id);
      return m.focus??m.point;
    };
    for(const p of people)for(const boundary of [5000,20000,36000,51000]){
      for(let ms=boundary-1600;ms<=boundary+1600;ms+=20){
        assert.ok(focus(ms-1,p).distanceTo(focus(ms,p))<.015, p.id+' at '+ms+' ms');
      }
    }
  }
});
