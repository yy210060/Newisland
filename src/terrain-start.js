import {hasSurfaces,saveSurfaces,validSurface} from './terrain-snapshot.js';
import {ranges, mainMapIslands, dailyIslands, overseasIslands} from './islands.js';

const ready=new WeakMap();
export function takeTerrain(island){
  const buffers=ready.get(island);
  ready.delete(island);
  return buffers;
}

// Start in parallel with the renderer imports. A blocked, stale or slow
// worker is expendable: every missing island uses the same local builder.
export function prepareTerrain(){
  if(typeof Worker==='undefined' || navigator.connection?.saveData ||
    navigator.hardwareConcurrency<=2)return;
  const sites=[...ranges,...overseasIslands,...dailyIslands,...mainMapIslands];
  const cache=import.meta.env?.PROD;
  const key=cache?JSON.stringify([import.meta.url,sites]):null;
  const revisit=cache && hasSurfaces(import.meta.url);
  let fields,worker,limit,complete=0,done=false,finish,cached=false;
  const pending=new Promise(resolve=>{finish=resolve;});
  function stop(){
    if(done)return;
    done=true;
    clearTimeout(limit);
    worker?.terminate();
    finish();
  }
  try{
    worker=new Worker(new URL('./terrain-worker.js',import.meta.url),{type:'module',name:'island-surfaces'});
    worker.onmessage=({data:{i,mesh,cached:hit,fields:baked}})=>{
      if(done)return;
      if(i!==complete || !sites[i] || !validSurface(mesh))return stop();
      if(i===0)fields=baked;
      ready.set(sites[i],mesh);
      if(++complete===sites.length){cached=hit===true;stop();}
    };
    worker.onmessageerror=stop;
    worker.onerror=event=>{event.preventDefault();stop();};
    limit=setTimeout(stop,10000);
    worker.postMessage(revisit?{sites,key}:sites);
  }catch{stop();}
  return {async settle(){
    if(!done){
      clearTimeout(limit);
      limit=setTimeout(stop,650);
      await pending;
    }
    performance.mark('islands:terrain',{detail:{ready:complete,total:sites.length,cached}});
    return fields;
  },afterDraw(buffers,painted){
    // Snapshot the meshes actually used, including any local fallbacks.
    if(!cache || (cached && !painted))return;
    const snapshot=sites.map(buffers);
    if(snapshot.every(validSurface))saveSurfaces(key,snapshot,painted??fields,import.meta.url);
  }};
}
