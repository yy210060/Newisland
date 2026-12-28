import test from 'node:test';
import assert from 'node:assert/strict';
import {createJournal} from '../src/resident-journal.js';
import {residents} from '../src/citizens.js';
import {residentPhase} from '../src/life-data.js';
import {residentObservation} from '../src/resident-observation.js';

function local(){
  const db=new Map();
  return {db,getItem:key=>db.get(key),setItem:(key,v)=>db.set(key,v),removeItem:key=>db.delete(key)};
}
const id=residents[0].id, other=residents[1].id;
test('Bounded event journal persists observations only and strips non-catalogue fields',()=>{
  const storage=local(),book=createJournal(storage);
  assert.equal(book.note('figure-27',{kind:'work',token:1},10),false);
  for(let i=0;i<200;i++){
    const event={kind:'ride',mode:'west-bus',token:i,comment:'not stored',place:'not stored',friend:'not stored'};
    assert.ok(book.note(id,event,i*5));
    assert.equal(book.note(id,event,i*5+1),false);
  }
  book.note(other,{kind:'friend',friend:id,token:2},10);
  assert.equal(storage.db.size,0);
  book.flush();
  assert.equal(storage.db.size,2);
  const restored=createJournal(storage);
  assert.equal(restored.read(id).length,48);
  assert.deepEqual(restored.read(id)[0],{at:995,token:199,kind:'ride',mode:'west-bus'});
  assert.equal(restored.note(id,{kind:'ride',mode:'west-bus',token:199},996),false);
  restored.note(id,{kind:'ride',mode:'bike',token:201},999);
  restored.clear(id);
  restored.flush();
  assert.equal(storage.db.size,1);
  assert.equal(createJournal(storage).read(other).length,1);
  assert.equal(createJournal(storage).read(id).length,0);
});
test('Malformed caches and blocked browser storage never interrupt the island',()=>{
  const fail=()=>{throw Error('unavailable');};
  for(const storage of [null,{getItem:fail,setItem:fail,removeItem:fail},{getItem:()=>'{'}]){
    const log=createJournal(storage);
    assert.deepEqual(log.read(id),[]);
    log.note(id,{kind:'friend',friend:other,token:10},20);
    log.flush();
    assert.equal(log.read(id).length,1);
    log.clear(id);
    assert.deepEqual(log.read(id),[]);
  }
});
test('All 50 simulated residents observe work and shop visits, without inventing rides or filling gaps',()=>{
  const epoch=Date.UTC(2026,11,1),log=createJournal();
  for(const [index,p] of residents.entries()){
    for(let at=epoch+1800000;at<epoch+2800000;at+=1500){
      const state=residentPhase(p,index,epoch,at);
      const event=residentObservation(p,state,at,null,null);
      if(event)log.note(p.id,event,at);
    }
    const rows=log.read(p.id);
    for(const kind of ['work','shop'])assert.ok(rows.some(e=>e.kind===kind),p.id+' '+kind);
    assert.equal(rows.some(e=>e.kind==='ride'),false);
  }
});
test('An observed event includes the local exhibition only on its host island',async()=>{
  const {readJournal,addEntry,clearJournal}=await import('../src/resident-journal.js');
  const exhibit={name:'冬季燈節',userData:{area:'learning-island'}};
  addEntry(id,{kind:'work',place:'school',token:1},50,exhibit);
  addEntry(id,{kind:'shop',place:'tower',token:2},100,exhibit);
  assert.equal(readJournal(id)[1].festival,'冬季燈節');
  assert.equal(readJournal(id)[0].festival,undefined);
  clearJournal(id);
});
