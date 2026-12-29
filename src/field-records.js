import {readLocal,storeLocal,escapeHtml} from './ui.js';
import {english} from './language.js';
import {memorialId} from './memorial.js';
import {isStory} from './news-format.js';

const store='scu-atlas-notes-v1';
export const label=(zh,en)=>english?en:zh;
export function canSave(id){
  return typeof id==='string' && /^[a-z0-9-]{1,54}$/.test(id) && id!==memorialId && id!=='figure-22' && id!=='figure-27';
}
export function records(){
  const data=readLocal(store,{});
  const ids=key=>Array.isArray(data[key])?[...new Set(data[key].filter(canSave))].slice(0,80):[];
  return {stops:ids('stops'),pins:ids('pins'),reading:Array.isArray(data.reading)?
    data.reading.filter(story=>isStory(story)).slice(0,30):[]};
}
export function remember(group,value){
  const data=records();
  if(group==='reading'){
    if(!isStory(value))return;
    const {title,summary,published,publisher,url}=value;
    data.reading=[{title,summary,published,publisher,url},...data.reading.filter(item=>item.url!==url)].slice(0,30);
  }else{
    if(!canSave(value)||!['pins','stops'].includes(group))return;
    const previous=data[group],rest=previous.filter(id=>id!==value);
    data[group]=group==='pins'&&previous.includes(value)?rest:[value,...rest].slice(0,80);
  }
  storeLocal(store,data);
}
export function pin(id){
  if(!canSave(id))return '';
  const saved=records().pins.includes(id);
  return '<button class="button secondary" type="button" data-pin="'+escapeHtml(id)+'" aria-pressed="'+saved+'">'+
    label('收進手冊','Bookmark')+'</button>';
}
export function clearNotes(){storeLocal(store,{});}

// Photos stay on the current device. Keep previews separate from full-size
// downloads, the progress keys and all cloud-backed profile data.
function album(operation){
  return new Promise((resolve,reject)=>{
    const open=indexedDB.open('scu-atlas-photos-v1',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('prints',{keyPath:'id',autoIncrement:true});
    open.onerror=()=>reject(open.error);
    open.onblocked=()=>reject(Error('Album busy'));
    open.onsuccess=()=>{
      const db=open.result;
      const tx=db.transaction('prints',operation?'readwrite':'readonly');
      const table=tx.objectStore('prints');
      const result=operation?operation(table):table.getAll();
      tx.oncomplete=()=>resolve(result?.result);
      tx.onabort=()=>reject(tx.error);
      db.close();
    };
  });
}
export const readAlbum=()=>album();
export const removePrint=id=>album(table=>table.delete(id));
export async function keepPrint(blob,where){
  const source=await createImageBitmap(blob);
  const canvas=document.createElement('canvas');
  const scale=Math.min(1,960/Math.max(source.width,source.height));
  canvas.width=Math.max(1,Math.round(source.width*scale));
  canvas.height=Math.max(1,Math.round(source.height*scale));
  try{canvas.getContext('2d').drawImage(source,0,0,canvas.width,canvas.height);}
  finally{source.close();}
  const src=canvas.toDataURL('image/jpeg',.88);
  const date=Date.now();
  return album(table=>{
    const add=table.add({src,date,where});
    add.onsuccess=()=>{
      const keys=table.getAllKeys();
      keys.onsuccess=()=>{for(const id of keys.result.slice(0,-12))table.delete(id);};
    };
    return add;
  });
}

export function recordArticles(current){
  document.addEventListener('click',event=>{
    const link=event.target.closest('.weekly-issue .news-sources a');
    if(!link)return;
    const edition=current(link.closest('.weekly-issue').dataset.weeklyIssue);
    const item=link.closest('details')?edition?.related:edition;
    if(item && link.href===item.url)remember('reading',item);
  },true);
}
