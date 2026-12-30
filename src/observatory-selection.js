import {readLocal,storeLocal} from './ui.js';
const storageKey='atlas-observatory-region-v1';
// Unavailable or archived exhibits must not survive in a device preference.
export function exhibitFor({items,recommended},id=readLocal(storageKey,null)){
  return items.find(s=>s.id===id)??items.find(s=>s.id===recommended)??items[0];
}
export function rememberExhibit(id){storeLocal(storageKey,id);}
