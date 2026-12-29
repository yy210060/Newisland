// The same worker packet carries surface geometry and its static shadows.
// Actual placements and painter revision still have to match at point of use.
export function contactCache(){
  let previous,hits=0;
  const next=new Map();
  return {
    restore(fields){
      if(fields instanceof Map)previous=fields;
    },
    field(id,version,size,paint){
      const data=readContact(previous?.get(id),version,size);
      if(data)hits++;
      const pixels=data||paint();
      next.set(id,{version,pixels});
      return pixels;
    },
    finish(){
      previous=null;
      performance.mark('islands:shading',{detail:{hits,total:next.size}});
    },
    snapshot(){
      // All fields are already backed by their render textures.
      if(hits!==next.size)return next;
      next.clear();
      return null;
    }
  };
}

export function readContact(entry,version,size){
  return entry?.version===version && entry.pixels instanceof Uint8Array &&
    entry.pixels.length===size ? entry.pixels : undefined;
}
