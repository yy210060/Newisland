import test from 'node:test';
import assert from 'node:assert/strict';
import {pbkdf2Sync, randomBytes} from 'node:crypto';
import {database} from '../scripts/qa-database.mjs';
import worker from '../worker/worker.js';
import {stories, localizedStories} from '../src/observatory-stories.js';
import {validateEdition} from '../src/observatory-rules.js';
import {catalog, resetCatalog} from '../src/observatory-catalog.js';

const origin = 'http://localhost';
const endpoint = '/api/promo/observatory', publicPath = '/api/observatory';
const base = stories.find(s => s.id === 'hk');
const modified = {...base, zh:{...base.zh,title:'語言與表達的新展覽'},en:{...base.en,title:'Press & speech'}};

function storage() {
  let object;
  return {
    reads:0, writes:0,
    async get(key) {
      assert.equal(key,'observatory/catalog-v1.json');
      this.reads++;
      return object;
    },
    async put(key,body,{onlyIf}) {
      assert.equal(key,'observatory/catalog-v1.json');
      if (object ? object.etag !== onlyIf.etagMatches : onlyIf.etagDoesNotMatch !== '*') return null;
      this.writes++;
      object = {etag:crypto.randomUUID(),json:async()=>JSON.parse(body)};
      return object;
    }
  };
}

function fixture(t) {
  const db = database();
  t.after(()=>db.sql.close());
  const password = randomBytes(16).toString('hex'), salt = randomBytes(16);
  const env = {DB:db, PROMO_MEDIA:storage(), PROMO_LOCAL_AUTH:'1', PROMO_ADMIN_EMAIL:'editor@example.invalid',
    PROMO_ADMIN_PASSWORD_HASH:salt.toString('hex')+':'+pbkdf2Sync(password,salt,100000,32,'sha256').toString('hex')};
  let cookie='';
  function call(path=endpoint, input, headers={}) {
    const method = input===undefined?'GET':path==='/api/promo/login'?'POST':'PUT';
    return worker.fetch(new Request(origin+path, {method, body:JSON.stringify(input),
      headers:{origin,cookie,'oai-authenticated-user-email':env.PROMO_ADMIN_EMAIL,
        'oai-authenticated-user-id':'editor','content-type':'application/json',...headers}}),env);
  }
  const login = async()=>{
    const response = await call('/api/promo/login',{username:'admin',password});
    assert.equal(response.status,200);
    cookie = response.headers.get('set-cookie').split(';')[0];
  };
  return {env,call,login};
}

test('only a current same-site curator session may read or change private exhibits',async t=>{
  const {env,call,login}=fixture(t);
  const payload={action:'recommend',key:'kr',version:'initial'};
  assert.equal((await call()).status,401);
  assert.equal((await call(endpoint,payload)).status,401);
  assert.equal((await call(publicPath,payload)).status,405);
  assert.equal(env.PROMO_MEDIA.reads,0);
  const response = await worker.fetch(new Request(origin+publicPath),{PROMO_MEDIA:env.PROMO_MEDIA});
  const first=await response.json();
  assert.equal(first.recommended,'hk');
  assert.equal(first.items.length,8);
  assert.equal(env.PROMO_MEDIA.reads,1);
  await login();
  assert.equal((await call(endpoint,payload,{origin:'https://example.org'})).status,403);
  assert.equal((await call(endpoint,payload,{'content-type':'text/plain'})).status,415);
  assert.equal((await call(endpoint,{...payload,long:'a'.repeat(21000)})).status,413);
  env.DB.sql.exec('DELETE FROM promo_sessions');
  assert.equal((await call(endpoint,payload)).status,401);
  assert.equal(env.PROMO_MEDIA.writes,0);
});

test('conditional R2 updates prevent stale overwrites even on first publication',async t=>{
  const {env,call,login}=fixture(t);
  await login();
  const race = async version=>{
    const responses=await Promise.all(['kr','tw'].map(key=>call(endpoint,{action:'recommend',key,version})));
    assert.deepEqual(responses.map(r=>r.status).sort(),[200,409]);
    return (await responses.find(r=>r.ok).json()).version;
  };
  await race(await race('initial'));
  assert.equal(env.PROMO_MEDIA.writes,2);
  assert.equal((await call(endpoint,{action:'recommend',key:'ua',version:'initial'})).status,409);
});

test('one current exhibition per region, a public archive, unlisted entries and a valid recommendation',async t=>{
  const {call,login}=fixture(t);
  await login();
  let state = await (await call()).json();
  async function change(action,key,more={}) {
    const response=await call(endpoint,{version:state.version,action,key,...more});
    assert.equal(response.status,200);
    state=await response.json();
    return (await call(publicPath)).json();
  }
  const added = await change('create',null,{id:'hk',edition:modified});
  assert.equal(added.items.length,8);
  const addedKey = added.items.find(s=>s.id==='hk').key;
  assert.notEqual(addedKey,'hk');
  assert.deepEqual(added.archives,[{key:'hk',id:'hk'}]);
  assert.deepEqual(added.items[0].edition,validateEdition(modified));
  const hidden = await change('hide',addedKey);
  assert.notEqual(hidden.recommended,'hk');
  assert.ok(!JSON.stringify(hidden).includes(addedKey));
  assert.ok(!JSON.stringify(hidden).includes(modified.en.title));
  assert.equal((await call(endpoint,{action:'recommend',key:addedKey,version:state.version})).status,400);
  await change('publish',addedKey);
  await change('recommend',addedKey);
  const restored = await change('publish','hk');
  assert.deepEqual(restored.items.find(row=>row.id==='hk'),{key:'hk',id:'hk'});
  assert.equal(restored.archives[0].key,addedKey);
  assert.equal(restored.recommended,'hk');
  const edited = await change('edit','hk',{edition:modified});
  assert.equal(edited.items.find(row=>row.id==='hk').edition.en.title,modified.en.title);
  for (const row of edited.items.slice(1)) await change('archive',row.key);
  assert.equal((await call(endpoint,{version:state.version,action:'hide',key:edited.items[0].key})).status,400);
});

test('all published stories are editable, but markup, untrusted sources and invalid dates never reach storage',async t=>{
  const {env,call,login}=fixture(t);
  for (const story of stories) assert.equal(validateEdition(story).date,story.date);
  await login();
  const payload={action:'edit',key:'hk',version:'initial'};
  for (const edition of [
    {...base,zh:{...base.zh,title:'<img src=x>'}}, {...base,en:{...base.en,action:''}},
    {...base,en:{...base.en,question:'a'.repeat(1001)}}, {...base,date:'2026-02-29'},
    {...base,category:'other'}, {...base,sources:[]},
    ...['javascript:void(0)','https://evil.example.org','https://www.un.org.evil.example.org/story',
      'https://user@www.un.org/news','http://www.un.org/'].map(url=>({...base,sources:[{label:'UN',url}]}))
  ]) assert.equal((await call(endpoint,{...payload,edition})).status,400);
  assert.equal(env.PROMO_MEDIA.writes,0);
});

test('localized visitors share one fetch, recover offline and refresh after an editor saves',async t=>{
  const {call,login}=fixture(t);
  const fetchMock=t.mock.method(globalThis,'fetch',()=>call(publicPath));
  resetCatalog();
  t.after(resetCatalog);
  const [zh,en]=await Promise.all([catalog(),catalog(true)]);
  assert.equal(fetchMock.mock.callCount(),1);
  assert.equal(zh.recommended,'hk');
  for (const [english, result] of [[false,zh],[true,en]]) {
    for (const row of localizedStories(english)) {
      assert.deepEqual(result.items.find(s=>s.id===row.id),{...row,key:row.id});
    }
  }
  await login();
  const data=await (await call(endpoint,{version:'initial',action:'create',id:'hk',edition:modified})).json();
  await call(endpoint,{version:data.version,action:'recommend',key:'tw'});
  resetCatalog();
  const update=await catalog(true);
  assert.equal(update.recommended,'tw');
  assert.equal(update.items[0].title,modified.en.title);
  assert.equal(update.items[0].scene,base.en.scene);
  assert.equal(update.archives[0].title,base.en.title);
  assert.equal(fetchMock.mock.callCount(),2);
  for (const response of [()=>Promise.reject(new Error('offline')),()=>Response.json({}),()=>new Response(null,{status:503})]) {
    fetchMock.mock.mockImplementation(response);
    resetCatalog();
    assert.deepEqual(await catalog(),zh);
  }
});
