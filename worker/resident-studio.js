import {validateStyle} from '../src/studio-data.js';
import {validateRoom} from '../src/suite-layout.js';
import {residentsById} from '../src/citizens.js';

// Store only approved keys in the existing claim. Deleting a claim therefore
// cannot leave the previous owner's studio behind for a new owner to inherit.
export async function studio(request,url,db,owner,json,reject,version){
  if(!['GET','PUT'].includes(request.method))return reject('不支援此操作。',405);
  const reading=request.method==='GET';
  const input=reading?null:await request.json();
  const id=reading?url.searchParams.get('id'):input?.id;
  const person=residentsById.get(id);
  if(!person)return reject('找不到這位居民。',404);
  if(reading){
    const row=await db.prepare(`SELECT owner, profile, ${version} AS version FROM claims WHERE kind='resident' AND item=?`).bind(id).first();
    if(!row)return reject('認領狀態已變動。',409);
    const {studio}=JSON.parse(row.profile);
    return json({home:studio?.home??null,...(owner&&row.owner===owner?{version:row.version,style:studio?.style??null}:{})});
  }
  if(!owner)return reject('請從認領時使用的瀏覽器操作。',403);
  const {part,value}=input;
  if(!['style','home'].includes(part)||typeof input.version!=='string')return reject('缺少設計項目或版本。');
  const clean=part==='style'?validateStyle(person,value):validateRoom(value);
  if(!clean)return reject('請確認造型、家具位置與出入口。');
  // Ownership and optimistic concurrency are checked by the same statement.
  // Preserve all unrelated fields, including data written by older clients.
  const revision=crypto.randomUUID();
  const result=await db.prepare(`UPDATE claims SET profile=json_set(profile, ?, json(?), '$.revision', ?), updated=?
    WHERE kind='resident' AND item=? AND owner=? AND ${version}=?`)
    .bind('$.studio.'+part,JSON.stringify(clean),revision,Date.now(),id,owner,input.version).run();
  if(!result.meta.changes)return reject('認領狀態或設計已變動，請重新開啟。',409);
  return json({ok:true,version:revision});
}
