// Only document IDs are recorded, after explicit opt-in. Re-resolve titles
// and links from their catalogues rather than trusting stored URLs or HTML.
import {readLocal} from './ui.js';
import {tour} from './content.js';
import {regions} from './observatory-rules.js';
export const noteTopics=[...tour,'world'];
const key='scu-atlas-study-v1';
function entry({type,id,key:edition}={}){
  if(typeof id!=='string')return;
  if(type==='case'&&tour.slice(1).includes(id)||type==='figure'&&/^figure-(?:[1-9]|1\d|2[0-7])$/.test(id))return {type,id};
  if(type==='world'&&regions.includes(id)&&typeof edition==='string'&&/^[a-z0-9-]{2,36}$/.test(edition))return {type,id,key:edition};
}
function clean(data){
  const notes={},recent=[],enabled=data?.enabled===true;
  for(const id of noteTopics){
    const note=data?.notes?.[id];
    if(typeof note==='string'&&note.trim())notes[id]=note.slice(0,800);
  }
  if(enabled&&Array.isArray(data.recent))for(const item of data.recent){
    const record=item&&entry(item);
    if(record&&!recent.some(r=>r.id===record.id&&r.key===record.key))recent.push(record);
    if(recent.length===30)break;
  }
  return {enabled,recent,notes};
}
export const study=()=>clean(readLocal(key,null));
function write(data){
  try{localStorage.setItem(key,JSON.stringify(clean(data)));return true;}
  catch{return false;}
}
export function recordStudy(item){
  const record=entry(item);
  if(!record)return;
  const data=study();
  if(data.enabled){data.recent.unshift(record);write(data);}
}
export function setHistory(enabled){return write({...study(),enabled});}
export function saveNote(topic,text){
  if(!noteTopics.includes(topic)||typeof text!=='string'||text.length>800)return false;
  const data=study();
  data.notes[topic]=text.trim();
  return write(data);
}
