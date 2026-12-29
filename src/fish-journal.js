// Only the six coastal catches can take a hook. The other two species
// are recorded by observation, never through angling's fallback pool.
export const habitatPools={
  harbor:['porgy','mullet','milkfish'],
  sand:['mullet','porgy'],
  reef:['grouper','porgy'],
  offshore:['mahi','mackerel']
};
export const reefSurvey=['clown'];
export const streamSurvey={id:'stream',name:'七家灣溪・溪流觀察',en:'Qijiawan Creek · Stream study'};
const key='scu-atlas-fish-journal-v1';
const session=new Map();

export function fishJournal(fish,sites,storage){
  const ids=new Set(fish.map(f=>f.id));
  function validSighting(id,cm,site){
    if(id==='salmon')return site===streamSurvey.id&&cm===null;
    return Number.isSafeInteger(cm)&&cm>0&&sites.some(s=>s.id===site);
  }
  // Keep legacy entries on disk, outside the new eight-species counter.
  const archived=Object.create(null);
  const data=Object.create(null);
  let saved=true;
  try{
    storage??=globalThis.localStorage;
    const raw=JSON.parse(storage?.getItem(key)??'{}');
    if(!storage)throw Error('Unavailable');
    for(const id of Object.keys(raw??{})){
      const r=raw?.[id];
      if(Number.isSafeInteger(r?.count)&&r.count>0&&validSighting(id,r.cm,r.site)&&
          Number.isFinite(r.date)&&r.date>0&&r.date<=8.64e15){
        const records=ids.has(id)?data:archived;
        records[id]={count:r.count,cm:r.cm,site:r.site,date:r.date};
      }
    }
  }catch{saved=false;}
  if(session.has(storage)){Object.assign(data,session.get(storage));saved=false;}
  function record(id,cm,site){
    if(!ids.has(id)||!validSighting(id,cm,site))return;
    const last=data[id];
    data[id]={count:(last?.count??0)+1,cm:cm===null?null:Math.max(last?.cm??0,cm),site,date:Date.now()};
    try{
      if(!storage)throw Error('Unavailable');
      storage.setItem(key,JSON.stringify({...archived,...data}));
      session.delete(storage);
      saved=true;
    }catch{
      saved=false;
      session.set(storage,{...data});
    }
    return !last;
  }
  return {record,entry:id=>data[id],get count(){return Object.keys(data).length;},get saved(){return saved;}};
}

// Retain taxon IDs bookmarked in the previous, larger edition.
const bookmarkKey='scu-atlas-fish-stars-v1';
let transient;
export function fishStars(storage){
  let saved=true,stars=new Set();
  try{
    storage??=globalThis.localStorage;
    const entries=JSON.parse(storage.getItem(bookmarkKey)??'[]');
    if(Array.isArray(entries))stars=new Set(entries.filter(id=>typeof id==='string'&&/^t[0-9]+$/.test(id)));
  }catch{saved=false;}
  if(transient?.storage===storage&&transient){stars=transient.stars;saved=false;}
  function toggle(id){
    if(typeof id!=='string'||!/^t[0-9]+$/.test(id))return;
    if(stars.has(id))stars.delete(id);
    else stars.add(id);
    try{
      storage.setItem(bookmarkKey,JSON.stringify([...stars]));
      if(transient?.storage===storage)transient=null;
      saved=true;
    }catch{transient={storage,stars};saved=false;}
  }
  return {stars,toggle,get saved(){return saved;}};
}
