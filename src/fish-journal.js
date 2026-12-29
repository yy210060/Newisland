// Game encounters, not a distribution map or fishing advice. Small reef fish
// are observed in the water, never hooked. All lengths are simulated.
export const habitatPools={
  harbor:['porgy','mullet','terapon','milkfish','bream'],
  sand:['terapon','bream','mullet','porgy','scad'],
  reef:['grouper','rabbit','bream','porgy','seabream'],
  offshore:['mahi','tuna','scad','mackerel']
};
export const reefSurvey=['clown','butterfly','sergeant','tang','trigger','idol'];
const key='scu-atlas-fish-journal-v1';
const session=new Map();

export function fishJournal(fish,sites,storage){
  const ids=new Set(fish.map(f=>f.id));
  const location=id=>sites.find(s=>s.id===id);
  const data=Object.create(null);
  let saved=true;
  try{
    storage??=globalThis.localStorage;
    const raw=JSON.parse(storage?.getItem(key)??'{}');
    if(!storage)throw Error('Unavailable');
    for(const id of ids){
      const r=raw?.[id];
      if(Number.isSafeInteger(r?.count)&&r.count>0&&Number.isSafeInteger(r.cm)&&r.cm>0&&
          location(r.site)&&Number.isFinite(r.date)&&r.date>0&&r.date<=8.64e15){
        data[id]={count:r.count,cm:r.cm,site:r.site,date:r.date};
      }
    }
  }catch{saved=false;}
  if(session.has(storage)){Object.assign(data,session.get(storage));saved=false;}
  function record(id,cm,site){
    if(!ids.has(id)||!Number.isSafeInteger(cm)||cm<1||!location(site))return;
    const last=data[id];
    data[id]={count:(last?.count??0)+1,cm:Math.max(last?.cm??0,cm),site,date:Date.now()};
    try{
      if(!storage)throw Error('Unavailable');
      storage.setItem(key,JSON.stringify(data));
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
