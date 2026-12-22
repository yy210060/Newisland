import test from 'node:test';
import assert from 'node:assert/strict';
import { database } from '../scripts/qa-database.mjs';
import { Box3, Vector3 } from 'three';
import api from '../worker/worker.js';
import { createHash } from 'node:crypto';
import { residents, animals } from '../src/citizens.js';
import { goods } from '../src/home-goods.js';
import { meetings, visitPosition } from '../src/neighbourhood.js';
import { curledPet } from '../src/sleeping-pet.js';

function fixture() {
  const DB=database();
  const db=DB.sql;
  db.exec('DROP TABLE home_collections');
  db.prepare("INSERT INTO claims VALUES('resident','resident-01',?,'{}',0)").run(createHash('sha256').update('3'.repeat(64)).digest('hex'));
  const env = {DB,base:120,RESIDENT_LEDGER:{idFromName:()=>1,get:()=>({fetch:()=>Response.json({
    now:Date.now(),epoch:Date.now(),states:[{id:'resident-01',balance:env.base,expenses:0}],entries:[]
  })})}};
  const request=(product,slot='bed',buy=true,id='resident-01',signed=true)=>api.fetch(new Request('https://local.test/api/home',{
    method:'POST',headers:signed?{cookie:'atlas-owner='+'3'.repeat(64)}:{},body:JSON.stringify({id,slot,buy,product,price:-100})
  }),env);
  return {db,request,env};
}

test('home goods require ownership and one explicit, funded debit per product',async()=>{
  const {db,request,env}=fixture();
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
  env.base=11;
  assert.equal((await request('planet','display')).status,409);
  assert.equal(JSON.parse(db.prepare('SELECT homes FROM home_collections').get().homes)['resident-01'].receipts.length,1);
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

test('motorcycles use the resident ledger, including duplicate requests and free reselection',async()=>{
  const {db,env,request}=fixture();
  const post=(product,buy=false,extra={})=>api.fetch(new Request('https://local.test/api/garage',{
    method:'POST',headers:{cookie:'atlas-owner='+'3'.repeat(64)},
    body:JSON.stringify({id:'resident-01',product,buy,price:0,...extra})
  }),env);
  assert.equal((await post('classic',true,{id:'resident-02'})).status,403);
  assert.equal((await post('classic')).status,409);
  const results=await Promise.all([post('classic',true),post('classic',true),request('linen')]);
  assert.deepEqual((await Promise.all(results.map(r=>r.json()))).map(r=>r.paid).sort((a,b)=>a-b),[0,10,94]);
  assert.equal((await post('sport',true)).status,409);
  assert.equal((await (await post(null)).json()).garage.selected,null);
  assert.equal((await (await post('classic')).json()).paid,0);
  assert.equal((await post('classic',false,{via:'ocean',viaPhase:'commute-shop'})).status,409);
  assert.equal((await post('classic',false,{via:'gender',viaPhase:'commute-shop'})).status,200);
  const life=await (await api.fetch(new Request('https://local.test/api/life?resident=resident-01'),env)).json();
  const state=life.states[0];
  assert.equal(state.balance,16);
  assert.deepEqual(state.decor.owned,['linen']);
  assert.deepEqual(state.garage.owned,['classic']);
  assert.equal(state.garage.via,'gender');
  assert.equal(state.garage.selected,'classic');
  assert.equal(life.entries.length,2);
  db.close();
});
