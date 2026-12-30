import {defaultRoom,findPlacement,validateRoom} from './suite-layout.js';
import {good} from './home-goods.js';
import {palettes,furnishingById} from './furnishings.js';
export {buildSuite} from './suite-scene.js';
export function roomLabel(room,en){
  const palette=palettes.find(p=>p.id===room?.theme);
  return palette&&(en?palette.en:palette.name);
}
export async function resolveRoom(person,api,latest){
  if(!latest&&!person.homeKey)return null;
  const data=latest??(person.homeKey==='default'?{home:'default'}:await api('studio?id='+person.id));
  if(!data.home)return null;
  const room=data.home==='default'?withHomeGoods(defaultRoom(person),person.decor):validateRoom(data.home);
  if(!room)throw Error('Invalid layout');
  return room;
}

// Draw purchases in the suggested room. In hand-arranged homes importing
// colours and an equivalent tabletop object is an explicit, undoable action.
export function withHomeGoods(room,decor={}){
  const wall=good(decor.wall)?.color??room.wall;
  const items=room.items.map(p=>{
    const f=furnishingById.get(p.id);
    const slot=f.category==='bed'?'bed':f.category==='seat'&&f.w>1?'sofa':null;
    const color=slot&&good(decor[slot])?.color;
    return color?{...p,color}:p;
  });
  const result={...room,items,wall};
  const id=({planet:'lamp9',herbs:'plant17',tea:'object2'})[decor.display];
  const color=good(decor.display)?.color;
  if(id&&color&&!items.some(p=>p.id===id&&p.color===color)){
    const place=findPlacement(result,id);
    if(place)items.push({...place,color});
  }
  return result;
}
