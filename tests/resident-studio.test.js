import test from 'node:test';
import assert from 'node:assert/strict';
import {defaultRoom,validateRoom} from '../src/suite-layout.js';
import {withHomeGoods,resolveRoom} from '../src/suite-load.js';
import {database} from '../scripts/qa-database.mjs';
import worker from '../worker/worker.js';
import {residents} from '../src/citizens.js';
import {applyRoster,presetStyle,validateStyle} from '../src/studio-data.js';
import {occasionLook} from '../src/look-design.js';
function fixture(){
  const db=database(),id='resident-02',person=residents.find(p=>p.id===id);
  const call=(path,body,cookie,method=body?'PUT':'GET')=>worker.fetch(new Request('https://atlas.example/api/'+path,{
    method,headers:cookie?{cookie}:{},body:body&&JSON.stringify(body)}),{DB:db});
  const claim=async(args={})=>{
    const res=await call('residents',{id,nickname:'Moon',message:'初來乍到',...args},null,'POST');
    assert.equal(res.status,201);
    return res.headers.get('set-cookie').split(';')[0];
  };
  const studio=async cookie=>(await call('studio?id='+id,null,cookie)).json();
  const rows=()=>db.sql.prepare('SELECT * FROM claims ORDER BY kind,item').all();
  return {db,id,person,call,claim,rows,studio};
}

test('legacy and animal records are byte-identical on read, preview and rejected submissions',async()=>{
  const {db,id,person,call,claim,rows,studio}=fixture();
  const cookie=await claim();
  assert.equal((await call('animals',{id:'pet-1',nickname:'原有名字',note:'原有介紹'},cookie,'POST')).status,201);
  db.sql.exec("UPDATE claims SET profile=json_remove(profile,'$.revision')");
  const before=rows();
  const list=(await (await call('residents',null,cookie)).json()).records;
  const copies=structuredClone(residents);
  applyRoster(copies,new Map(list.map(p=>[p.id,p])));
  assert.equal(copies.find(p=>p.id===id).design,null);
  assert.equal(copies.find(p=>p.id===id).homeKey,null);
  assert.equal(copies.filter(p=>p.design).length,46);
  const {version}=await studio(cookie);
  assert.match(version,/^legacy:/);
  assert.equal((await studio()).version,undefined);
  const req={id,version,part:'style',value:presetStyle(person)};
  assert.equal((await call('studio',req)).status,403);
  assert.equal((await call('studio',req,'atlas-owner='+'b'.repeat(64))).status,409);
  for(const data of [{part:'nickname'},{id:'pet-1'},{value:{...req.value,daily:{height:8}}},{part:'home',value:{items:[]}}]){
    assert.ok((await call('studio',{...req,...data},cookie)).status>=400);
  }
  assert.deepEqual(rows(),before);
});
test('explicit style save leaves claim fields and pet untouched, old edits retain wardrobe, release clears design',async()=>{
  const {id,person,call,claim,rows,studio}=fixture();
  const cookie=await claim();
  await call('animals',{id:'pet-1',nickname:'Kitten'},cookie,'POST');
  const before=rows();
  const {version}=await studio(cookie);
  const style=presetStyle(person);
  style.rain=occasionLook(style.daily,'rain');
  assert.deepEqual(validateStyle(person,style),style);
  const req={id,version,part:'style',value:style};
  assert.equal((await call('studio',req,cookie)).status,200);
  assert.equal((await call('studio',req,cookie)).status,409);
  assert.deepEqual(rows()[0],before[0]);
  const profile=JSON.parse(before[1].profile),after=JSON.parse(rows()[1].profile);
  for(const key of Object.keys(profile))if(key!=='revision')assert.deepEqual(after[key],profile[key]);
  assert.equal((await call('residents',{id,nickname:'Moonrise'},cookie)).status,200);
  assert.deepEqual((await studio(cookie)).style,style);
  const item=(await (await call('residents')).json()).records[0];
  assert.equal(item.homeKey,undefined);
  assert.equal(item.revision,undefined);
  assert.deepEqual(item.style,style);
  assert.equal((await call('residents',{id},cookie,'DELETE')).status,200);
  assert.equal((await studio(await claim())).style,null);
});
test('new claim saves a complete valid look and home choice together',async()=>{
  const {person,claim,call,studio}=fixture();
  const style=presetStyle(person);
  assert.equal((await call('residents',{id:'resident-49',nickname:'Keep GLB',style,createStudio:true},null,'POST')).status,400);
  const cookie=await claim({style,createStudio:true});
  assert.deepEqual((await studio(cookie)).style,style);
  assert.equal((await studio(cookie)).home,'default');
});

test('a room can be saved only by its owner, without changing the wardrobe, biography or pet',async()=>{
  const {person,id,claim,call,studio,rows}=fixture();
  const style=presetStyle(person);
  const cookie=await claim({style,createStudio:true});
  await call('animals',{id:'pet-1',nickname:'Companion'},cookie,'POST');
  const before=rows(),{version}=await studio(cookie);
  const value=defaultRoom(person,'coast');
  value.wall='#ffefcd';
  const req={id,version,part:'home',value};
  const overlap={...value,items:[...value.items,value.items[0]]};
  assert.equal((await call('studio',{...req,value:overlap},cookie)).status,400);
  assert.equal((await call('studio',req,'atlas-owner='+'3'.repeat(64))).status,409);
  assert.deepEqual(rows(),before);
  assert.equal((await call('studio',req,cookie)).status,200);
  assert.equal((await call('studio',req,cookie)).status,409);
  const updated=await studio(cookie),publicRoom=await studio();
  assert.deepEqual(publicRoom,{home:value});
  assert.deepEqual(updated.style,style);
  assert.notEqual(updated.version,version);
  const record=(await (await call('residents')).json()).records[0];
  assert.notEqual(record.homeKey,updated.version);
  assert.ok(record.homeKey);
  assert.equal(record.studio,undefined);
  assert.equal(record.home,undefined);
  const expected=JSON.parse(before[1].profile);
  expected.studio.home=value;
  expected.revision=updated.version;
  assert.deepEqual(JSON.parse(rows()[1].profile),expected);
  assert.deepEqual(rows()[0],before[0]);
});

test('home shop and layout editor can be used together without changing purchases or overwriting a saved layout',async()=>{
  const {person}=fixture();
  for(const display of ['herbs','planet','tea']){
    const decor={bed:'indigo',wall:'shell',sofa:'coral',display};
    const suite={...person,homeKey:'default',decor};
    const room=await resolveRoom(suite);
    assert.deepEqual(validateRoom(room),room);
    assert.equal(room.wall,'#edbdac');
    assert.equal(room.items[0].color,'#42578b');
    assert.ok(room.items.some(p=>p.color==='#c76e61'));
    assert.equal(room.items.length,defaultRoom(person).items.length+1);
    assert.deepEqual(withHomeGoods(room,decor),room);
    const saved=defaultRoom(person,'forest');
    assert.deepEqual(await resolveRoom(suite,null,{home:saved}),saved);
  }
});
test('a change of owner also resets the in-memory suite and its label',()=>{
  const {person}=fixture();
  const entry={...person,roomDesign:defaultRoom(person),roomLabel:'Test',homeKey:'42'};
  applyRoster([entry],new Map());
  assert.equal(entry.roomLabel,null);
  assert.equal(entry.roomDesign,null);
  assert.equal(entry.homeKey,'default');
});
