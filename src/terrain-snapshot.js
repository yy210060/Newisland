// One replaceable snapshot. The caller uses the hashed build URL, which
// changes with the worker/terrain recipe, and the actual island parameters.
export function validSurface(mesh){
  const size=mesh?.position?.length;
  return size>0 && size%3===0 && mesh.position instanceof Float32Array &&
    mesh.normal instanceof Float32Array && mesh.normal.length===size &&
    mesh.color instanceof Float32Array && mesh.color.length===size &&
    mesh.uv instanceof Float32Array && mesh.uv.length*3===size*2 &&
    (mesh.index instanceof Uint16Array || mesh.index instanceof Uint32Array) &&
    mesh.index.length>0 && mesh.index.length%3===0 &&
    Number.isInteger(mesh.shoreCount) && mesh.shoreCount>=0 && mesh.shoreCount<=mesh.index.length &&
    Number.isInteger(mesh.tidalStart) && mesh.tidalStart>=0;
}

function access(run,skip){
  try{
    const open=indexedDB.open('atlas-surfaces',1);
    open.onupgradeneeded=()=>open.result.createObjectStore('scene');
    open.onerror=open.onblocked=skip;
    open.onsuccess=()=>{
      const db=open.result;
      try{run(db);}catch{skip();}
      finally{db.close();}
    };
  }catch{skip();}
}

const hint='scu-atlas-surface-version';
export function hasSurfaces(version){
  try{return localStorage.getItem(hint)===version;}
  catch{return false;}
}

export function readSurfaces(key,loaded){
  const miss=()=>loaded(null);
  access(db=>{
    const get=db.transaction('scene').objectStore('scene').get(key);
    get.onsuccess=()=>loaded(get.result);
    get.onerror=miss;
  },miss);
}

export function saveSurfaces(key,meshes,fields,version){
  // IndexedDB clones the buffers. Do this once outside the opening frame,
  // with a single atomic replacement so a quota error keeps the old entry.
  access(db=>{
    const store=db.transaction('scene','readwrite').objectStore('scene');
    store.transaction.oncomplete=()=>{
      try{localStorage.setItem(hint,version);}catch{/* Optional hint only. */}
    };
    store.clear();
    store.put({meshes,fields},key);
    fields?.clear();
    meshes.length=0;
  },()=>{meshes.length=0;});
}
