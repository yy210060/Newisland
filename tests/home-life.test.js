import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { Box3, Vector3 } from 'three';
import api from '../worker/worker.js';
import { ResidentLedger } from '../worker/resident-ledger-object.js';
import { residents, animals } from '../src/citizens.js';
import { goods } from '../src/home-goods.js';
import { meetings, visitPosition } from '../src/neighbourhood.js';
import { curledPet } from '../src/sleeping-pet.js';

function fixture() {
  const db = new DatabaseSync(':memory:');
  const storage = {
    sql:{exec(query,...args) {
      if (query.includes('CREATE TABLE simulation_clock')) db.exec(query);
      else {
        const rows = db.prepare(query).all(...args);
        return { toArray:()=>rows, rowsWritten:0 };
      }
    }},
    transactionSync(cb) {
      db.exec('BEGIN');
      try { const value=cb(); db.exec('COMMIT'); return value; }
      catch(e){ db.exec('ROLLBACK'); throw e; }
    }
  };
  const obj = new ResidentLedger({storage},{});
  obj.open();
  db.exec("INSERT INTO resident_import(singleton,source_commit,complete) VALUES (1,'',1); INSERT INTO simulation_clock(singleton,epoch,accounted_until) VALUES (1,1,1)");
  const env = {DB: {prepare:()=>({bind:(id)=>({first:()=>id==='resident-01'?{}:null})})},
    RESIDENT_LEDGER:{idFromName:()=>1,get:()=>({fetch:(url,opts)=>obj.fetch(new Request(url,opts))})}};
  const request=(product,slot='bed',buy=true,id='resident-01',signed=true)=>api.fetch(new Request('https://local.test/api/home',{
    method:'POST',headers:signed?{cookie:'atlas-owner='+'3'.repeat(64)}:{},body:JSON.stringify({id,slot,buy,product,price:-100})
  }),env);
  return {db,request,env};
}

test('home goods require ownership and one explicit, funded debit per product',async()=>{
  const {db,request,env}=fixture();
  const {ledgerTriggers}=await import('../worker/resident-ledger-schema.js');
  db.exec(ledgerTriggers);
  assert.equal((await request('linen','bed',true,'resident-01',false)).status,403);
  assert.equal((await request('linen','bed',true,'resident-02')).status,403);
  assert.equal((await request('linen','bed',false)).status,409);
  assert.equal((await request('linen','wall')).status,409);
  assert.equal((await request('unknown')).status,409);
  const pair=await Promise.all([request('linen'),request('linen')]);
  const results=await Promise.all(pair.map(r=>r.json()));
  assert.deepEqual(results.map(r=>r.paid).sort((a,b)=>a-b),[0,10]);
  assert.equal((await (await request(null)).json()).balance,110);
  assert.equal((await (await request('linen','bed',false)).json()).paid,0);
  const life=await (await api.fetch(new Request('https://local.test/api/life?resident=resident-01'),env)).json();
  assert.equal(life.states[0].decor.selected.bed,'linen');
  assert.equal(life.states[0].expenses,10);
  assert.equal(life.entries.length,1);
  db.exec("UPDATE resident_latest SET balance_delta=-119");
  assert.equal((await request('planet','display')).status,409);
  assert.equal(db.prepare('SELECT count(*) AS n FROM ledger').get().n,1);
  db.close();
});

test('catalog prices and guest routines stay separate from trip and work phases',()=>{
  assert.equal(new Set(goods.map(g=>g.id)).size,12);
  const [a,b]=residents.slice(30,32);
  const states=new Map([a,b].map((p,i)=>[p.id,{phase:'sleep',startsAt:-16731*i,endsAt:102000-16731*i}]));
  const meal=meetings(states,13000,false);
  const guest=meal.get(b.id);
  assert.equal(guest.action,'meal');
  assert.equal(guest.location,a.id);
  assert.ok(visitPosition(guest,{occupant:a,x:0,y:1,z:0},new Vector3()));
  assert.equal(visitPosition(guest,{occupant:b},new Vector3()),false);
  assert.equal(meetings(states,35000,true).get(a.id).label,'在屋簷下避雨');
  assert.equal(meetings(states,35000,false).get(a.id).label,'和鄰居散步');
  assert.equal(meetings(states,80000,false).size,0);
  for(const s of states.values()){s.startsAt+=960000;s.endsAt+=960000;}
  const play=meetings(states,995000,false);
  assert.ok(play.get(a.id).playing && play.get(b.id).playing);
  states.get(a.id).phase='commute-work';
  assert.equal(meetings(states,995000,false).size,0);
});

test('all curled pets fit the mat and breathe without sliding',()=>{
  for(const pet of animals) {
    const mesh=curledPet(pet);
    for(const t of [0,1,3]){
      mesh.userData.breathe(t);
      const bounds=new Box3().setFromObject(mesh,true);
      assert.ok(bounds.min.y>=-.02 && bounds.max.y<.65);
      assert.ok(bounds.min.x>-.6 && bounds.max.x<.6 && bounds.min.z>-.65 && bounds.max.z<.65);
    }
  }
});
