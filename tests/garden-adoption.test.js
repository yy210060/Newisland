import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomBytes} from 'node:crypto';
import worker from '../worker/worker.js';
import {database} from '../scripts/qa-database.mjs';
import {gardenCat as id} from '../src/pet-home.js';
import {animals as catalog} from '../src/citizens.js';

const manage='/api/promo/claims',policy=manage+'/adoption',animals='/api/animals';
async function fixture(){
  const db=database(),password=randomBytes(32).toString('base64url');
  let file,puts=0;
  const bucket={
    async get(key){return file?.key===key?file:null;},
    async put(key,data,{onlyIf}){
      if(file?file.etag!==onlyIf.etagMatches:onlyIf.etagDoesNotMatch!=='*')return null;
      file={key,etag:String(++puts),json:async()=>JSON.parse(data)};
      return file;
    }
  };
  const env={DB:db,PROMO_MEDIA:bucket,PROMO_PAGES_HOST:'atlas.example',
    PROMO_PAGES_ACCESS_HASH:createHash('sha256').update(password).digest('hex')};
  const api=(path,method='GET',data,cookie='')=>worker.fetch(new Request('https://atlas.example'+path,{
    headers:{'content-type':'application/json',cookie},method,body:JSON.stringify(data)
  }),env);
  const login=await api('/api/promo/login','POST',{username:'admin',password});
  if(!login.ok)throw Error('Login '+login.status+' '+(await login.json()).error);
  const session=login.headers.getSetCookie()[0].split(';')[0];
  const admin=(method,data)=>api(manage,method,data,session);
  const toggle=(open,version='initial')=>api(policy,'PUT',{open,version},session);
  const rows=()=>db.sql.prepare('SELECT * FROM claims ORDER BY item').all();
  const checkDirectory=async(open)=>{
    const {ids,adoptionIds}=await (await api(animals+'/directory')).json();
    const all=catalog.map(item=>item.id);
    assert.deepEqual(ids,all);
    assert.deepEqual(adoptionIds,all.filter(item=>open||item!==id));
  };
  return {env,api,admin,toggle,rows,checkDirectory};
}

test('the full pet directory stays visible when adoption is closed or policy storage fails',async()=>{
  const {api,admin,env,checkDirectory,rows}=await fixture();
  await checkDirectory(false);
  assert.equal((await api(policy,'PUT',{open:true,version:'initial'})).status,401);
  const other={id:'pet-1',nickname:'Other'};
  assert.equal((await api(animals,'POST',other)).status,201);
  const before=rows();
  const {garden,records}=await (await admin()).json();
  assert.deepEqual(garden,{open:false,version:'initial'});
  for(const storage of [env.PROMO_MEDIA,undefined,{get(){throw Error('offline');}}]){
    env.PROMO_MEDIA=storage;
    await checkDirectory(false);
    assert.equal((await api(animals,'POST',{id,nickname:'Test'})).status,409);
    assert.equal((await admin('POST',{id,nickname:'Test'})).status,409);
    assert.equal((await admin('PUT',{...records[0],target:id})).status,409);
    assert.deepEqual(rows(),before);
  }
});
test('only an explicit, fresh admin change opens adoption, closing preserves ownership, note and companion',async()=>{
  const {api,admin,toggle,checkDirectory,rows}=await fixture();
  const draft={id,nickname:'Example',note:'No edits'};
  const first=await api('/api/residents','POST',{id:'resident-02',nickname:'Resident'});
  const owner=first.headers.get('set-cookie').split(';')[0];
  const resident=rows();
  assert.equal((await toggle('true')).status,400);
  const on=await (await toggle(true)).json();
  await checkDirectory(true);
  assert.equal((await toggle(false)).status,409);
  assert.deepEqual(rows(),resident);
  assert.equal((await api(animals,'POST',draft,owner)).status,201);
  const before=rows();
  assert.equal((await toggle(false,on.version)).status,200);
  await checkDirectory(false);
  assert.deepEqual(rows(),before);
  assert.deepEqual((await (await api(animals)).json()).records,
    [{...draft,companion:'resident-02',mine:false}]);
  assert.deepEqual((await (await api(animals,'GET',undefined,owner)).json()).records,
    [{...draft,companion:'resident-02',mine:true}]);
  assert.equal((await api(animals,'DELETE',{id},owner)).status,200);
  await checkDirectory(false);
  assert.equal((await api(animals,'POST',draft)).status,409);
  assert.deepEqual(rows(),resident);
  const {garden}=await (await admin()).json();
  assert.equal((await toggle(true,garden.version)).status,200);
  assert.equal((await api(animals,'POST',draft)).status,201);
});
