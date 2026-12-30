import test from 'node:test';
import assert from 'node:assert/strict';
import ui from '../src/english-ui.json' with {type:'json'};
import education from '../src/english-education.json' with {type:'json'};
import {makeTranslator} from '../src/translator.js';
import {walkDestinations,rides} from '../src/walk-destinations.js';
import {fishingSites} from '../src/fishing-sites.js';
import {cinemaDoor} from '../src/walk-cinema.js';
import {walkRooms} from '../src/walk-rooms.js';
import {walkStops} from '../src/walk-stops.js';
import {stopId} from '../src/walk-ticket.js';

for(const english of [false,true]){
  const t=english?makeTranslator({...ui,...education}):s=>s;
  const locale=english?'en':'zh-TW';
  test(locale+' walking menu has unique, labelled destinations and exactly one cinema entrance',()=>{
    const {trails,groups}=walkDestinations(english,t);
    const options=[...groups.values()].flat();
    for(const label of [...groups.keys(),...options.flatMap(o=>[o.id,o.name])]){
      assert.ok(label?.trim());
      assert.doesNotMatch(label,/undefined|null/);
      if(english)assert.doesNotMatch(label,/\p{Script=Han}/u);
    }
    assert.equal(new Set(options.map(o=>o.id)).size,options.length);
    assert.equal(new Set(options.map(o=>o.name)).size,options.length);
    assert.equal(new Set(trails.map(r=>r.id)).size,trails.length);
    assert.deepEqual(new Set(options.map(o=>o.id)),new Set([...trails.map(r=>r.id),...rides,'scenarios','fishbook']));
    assert.deepEqual(groups.get(t('互動體驗')).find(o=>o.id==='cinema'),
      {id:'cinema',name:english?'Shengping Theater':'昇平戲院'});
    assert.equal(trails.find(r=>r.id==='cinema').arrival,cinemaDoor);
    assert.equal(trails[0].id,'campus');
  });
  test(locale+' fishing spots, bus platforms and interior arrivals retain their own access points',()=>{
    const {groups,trails}=walkDestinations(english,t);
    const byID=new Map(trails.map(r=>[r.id,r]));
    assert.deepEqual(groups.get(t('漁港釣魚')),fishingSites.map(site=>({id:site.id,name:english?site.en:site.name})));
    for(const site of fishingSites)assert.equal(byID.get(site.id).arrival,site);
    for(const {place,landing} of walkRooms)assert.equal(byID.get(place.id).arrival,landing);
    for(const stop of walkStops.filter(s=>s.kind==='bus')){
      const id=stopId(stop);
      const option=groups.get(t('B1 公車站')).find(o=>o.id===id);
      assert.ok(option.name.includes('B1')&&option.name.includes(t(stop.name)));
      assert.equal(byID.get(id).points[0],stop.point);
    }
  });
}
