// This store is device-local. It is intentionally separate from claims, the
// resident clock, and the shared household ledger.
export const fresh=()=>({friends:[],outfit:0,home:{},records:{},bag:[],slow:false,chair:false});
export function record(profile,id,points,gear){
  const r=profile.records[id]??={visits:0,best:0};
  r.visits++;
  r.best=Math.max(r.best,Math.round(Number(points)||0));
  if(gear&&!profile.bag.includes(gear))profile.bag.push(gear);
}
const memory=fresh();
let pending;
export function passport(){
  return pending??=new Promise(resolve=>{
    const fallback=()=>resolve({profile:memory,save:()=>false,local:false});
    let request;
    try{request=indexedDB.open('atlas-outings',1);}catch{return fallback();}
    request.onerror=request.onblocked=fallback;
    request.onupgradeneeded=()=>request.result.createObjectStore('play');
    request.onsuccess=()=>{
      const db=request.result;
      db.onversionchange=()=>db.close();
      const read=db.transaction('play').objectStore('play').get('guest');
      read.onerror=fallback;
      read.onsuccess=()=>{
        const profile=Object.assign(memory,read.result);
        const book={profile,local:true,save(){
          try{
            const tx=db.transaction('play','readwrite');
            tx.objectStore('play').put(profile,'guest');
            tx.onabort=()=>{book.local=false;};
          }catch{book.local=false;}
          return book.local;
        }};
        resolve(book);
      };
    };
  });
}
