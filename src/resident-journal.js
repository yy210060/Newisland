import {ridgePlaces} from './ridge-catalog.js';
import {residentsById} from './citizens.js';
import {placesById} from './places.js';
import {products} from './life-data.js';

const prefix='scu-atlas-journal-v1:';
const limit=48;
const calendar=new Set(['春季花展','夏日風箏','秋收市集','冬季燈節','世界人權日']);
const kinds=new Set(['work','shop','hobby','friend','ride','visit','trip','excursion']);
const vehicles=new Set(['rail','west-bus','motorcycle','bike','plane','shuttle','duck','forest','cable']);
const keyOf=e=>[e.kind,e.token,e.mode,e.place,e.friend].join('/');
const validTime=v=>Number.isSafeInteger(v) && Math.abs(v)<8.64e15;

// Allow only catalogue IDs. Never copy a claim, nickname, message, financial
// record, position or API snapshot into the journal, including on readback.
function clean(e){
  if(!kinds.has(e?.kind) || !validTime(e.at) || !validTime(e.token))return;
  const event={at:e.at,kind:e.kind,token:e.token};
  if(placesById.has(e.place))event.place=e.place;
  if(event.place && calendar.has(e.festival))event.festival=e.festival;
  if(vehicles.has(e.mode))event.mode=e.mode;
  if(residentsById.has(e.friend))event.friend=e.friend;
  if(e.kind==='excursion'){
    if(!Object.hasOwn(ridgePlaces,e.site) || (!event.friend && e.solo!==true))return;
    const stop=e.stop??0;
    if(!Number.isInteger(stop) || !ridgePlaces[e.site][stop])return;
    return {at:e.at,kind:e.kind,token:e.token,site:e.site,stop,
      ...(event.friend?{friend:event.friend}:{solo:true})};
  }
  if(Number.isInteger(e.product) && products[e.product])event.product=e.product;
  if((e.kind==='ride' && !event.mode) || (e.kind==='friend' && !event.friend))return;
  return event;
}

export function createJournal(storage){
  const rows=new Map(),dirty=new Set(),last=new Map();
  function read(id){
    if(!residentsById.has(id))return [];
    if(!rows.has(id)){
      let list=[];
      try {
        const data=JSON.parse(storage?.getItem(prefix+id) || '[]');
        if(Array.isArray(data))list=data.slice(0,limit).map(clean).filter(Boolean).sort((a,b)=>b.at-a.at);
      }catch{ /* private browsing or an unreadable old cache */ }
      rows.set(id,list);
    }
    return rows.get(id);
  }
  function note(id,event,at){
    if(!residentsById.has(id) || !event)return false;
    const key=keyOf(event);
    if(last.get(id)===key)return false;
    const safe=clean({...event,at});
    if(!safe || safe.friend===id)return false;
    const journal=read(id);
    last.set(id,key);
    if(journal.some(row=>keyOf(row)===key))return false;
    journal.unshift(safe);
    if(journal.length>limit)journal.length=limit;
    dirty.add(id);
    return true;
  }
  function clear(id){
    if(!residentsById.has(id))return;
    dirty.delete(id);
    rows.set(id,[]);
    try{storage?.removeItem(prefix+id);}catch{ /* in-memory only */ }
  }
  function flush(){
    for(const id of dirty){
      try{storage?.setItem(prefix+id,JSON.stringify(rows.get(id)));}catch{ /* stay usable without disk */ }
    }
    dirty.clear();
  }
  function changed(key,removed){
    if(key===null){rows.clear();last.clear();dirty.clear();}
    else if(key.startsWith(prefix)){
      const id=key.slice(prefix.length);
      if(removed)dirty.delete(id);
      if(!dirty.has(id))rows.delete(id);
    }
  }
  return {read,note,clear,flush,changed};
}

let storage;
try{storage=globalThis.localStorage;}catch{ /* disabled storage */ }
const journal=createJournal(storage);
let pending;
if(typeof window!=='undefined' && storage){
  window.addEventListener('pagehide',journal.flush);
  window.addEventListener('storage',e=>journal.changed(e.key,e.newValue===null));
}
export const readJournal=journal.read;
export const clearJournal=journal.clear;
export function addEntry(id,event,at,exhibit){
  if(exhibit && event.place && placesById.get(event.place)?.island===exhibit.userData.area){
    event.festival=exhibit.name.split('｜')[0];
  }
  if(journal.note(id,event,at) && !pending && storage){
    pending=setTimeout(()=>{pending=undefined;journal.flush();},1800);
  }
}
