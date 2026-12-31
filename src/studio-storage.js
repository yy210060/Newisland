import {findPlacement,maxFurnishings,movePlacement,roomError,snapPlacement} from './suite-layout.js';

// A bundle lives only in this editor's undo history. Keep desktop accessories
// with their support, but never carry an old room index into a new layout.
export function packFurniture(room,index){
  return [room.items[index],...room.items.filter(p=>p.on===index)];
}

export function unpackFurniture(room,bundle){
  const index=room.items.length;
  if(index+bundle.length>maxFurnishings)return null;
  const [main,...contents]=bundle;
  const first={...main};delete first.on;
  const items=[...room.items,first,...contents.map(p=>({...p,on:index}))];
  return {...room,items};
}

// One-click and keyboard placement prefer the original spot. The existing
// validator still checks every wall, accessory, walkway and doorway.
export function putBack(room,bundle){
  const draft=unpackFurniture(room,bundle);
  if(!draft)return null;
  const i=room.items.length,p=draft.items[i];
  const original=movePlacement(draft,i,snapPlacement(draft,i,p.x,p.z));
  if(!roomError(original))return original;
  const available=findPlacement(room,p.id);
  if(!available)return null;
  const next=movePlacement(draft,i,{...p,...available});
  return roomError(next)?null:next;
}
