import {terrainBuffers} from './terrain-shape.js';
import {readSurfaces,validSurface} from './terrain-snapshot.js';

// Keep disk reads and mesh generation off the UI queue. Transfer the same
// buffers regardless of their source, including exact normals and UVs.
self.onmessage=({data})=>{
  const sites=data.sites??data;
  let sent=false;
  function deliver(record){
    const items=record?.meshes;
    if(sent)return;
    sent=true;
    const cached=Array.isArray(items) && items.length===sites.length && items.every(validSurface);
    for(const [i,site] of sites.entries()){
      const mesh=cached?items[i]:terrainBuffers(site);
      const buffers=[mesh.position.buffer,mesh.normal.buffer,mesh.uv.buffer,mesh.color.buffer,mesh.index.buffer];
      let fields;
      if(cached && !i && record.fields instanceof Map){
        fields=record.fields;
        for(const entry of fields.values())if(entry?.pixels instanceof Uint8Array)buffers.push(entry.pixels.buffer);
      }
      self.postMessage({i,mesh,cached,fields},buffers);
    }
  }
  if(data.key)readSurfaces(data.key,deliver);
  else deliver();
};
