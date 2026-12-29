import test from 'node:test';
import assert from 'node:assert/strict';
import {habitatPools,reefSurvey,fishJournal} from '../src/fish-journal.js';
import {angling,shoal} from '../src/angling.js';

function advance(game,time,relaxed=false){
  for(let i=0;i<time*10;i++)game.tick(.1,relaxed);
}
test('an early hook, a missed bite and excessive tension have different recovery paths',()=>{
  const g=angling(()=>.32,'harbor');
  g.act();advance(g,1);g.act();
  assert.equal(g.state().reason,'early');
  g.act();advance(g,12);
  assert.equal(g.state().reason,'late');
  g.act();advance(g,4);
  assert.equal(g.state().phase,'bite');
  g.act();for(let i=0;i<5&&g.state().phase==='reeling';i++)g.act();
  assert.equal(g.state().reason,'snap');
  g.act();assert.equal(g.state().phase,'casting');
});
test('every species can be caught and released without a timed reaction or key hold',()=>{
  const observed=new Set(reefSurvey);
  for(const [habitat,pool] of Object.entries(habitatPools))for(let i=0;i<pool.length;i++){
    const g=angling(()=>(i+.2)/pool.length,habitat);
    g.act();advance(g,650,true);assert.equal(g.state().phase,'bite');
    g.act();advance(g,650,true);
    for(let turn=0;turn<24&&g.state().phase==='reeling';turn++){
      const {pull,load}=g.state();
      g.act(pull+load>100);
    }
    const id=shoal[g.state().fish].id;
    assert.equal(id,pool[i]);
    assert.ok(!reefSurvey.includes(id));
    observed.add(id);
    assert.equal(g.state().phase,'caught');
    assert.equal(g.state().released,0);
    g.act();assert.equal(g.state().released,1);
    assert.equal(g.state().phase,'ready');
  }
  assert.deepEqual(observed,new Set(shoal.map(f=>f.id)));
});


test('the personal atlas keeps the largest length, latest site and repeat sightings across visits',()=>{
  let raw='invalid';
  const db={getItem:()=>raw,setItem:(_,v)=>raw=v};
  const sites=[{id:'first'},{id:'next'}];
  const open=()=>fishJournal(shoal,sites,db);
  const atlas=open();
  assert.equal(atlas.count,0);
  assert.ok(atlas.record('porgy',35,'first'));
  assert.ok(!atlas.record('porgy',28,'next'));
  atlas.record('constructor',7,'next');
  atlas.record('clown',7,'nonexistent');
  assert.equal(open().count,1);
  assert.equal(open().entry('porgy').count,2);
  assert.equal(open().entry('porgy').cm,35);
  assert.equal(open().entry('porgy').site,'next');
});

test('blocked storage keeps catches when reopening a different site in the same page',()=>{
  const db={getItem:()=>null,setItem(){throw new Error('storage disabled');}};
  const open=()=>fishJournal(shoal,[{id:'pier'}],db);
  open().record('mullet',33,'pier');
  assert.equal(open().entry('mullet').cm,33);
  assert.equal(open().saved,false);
});
