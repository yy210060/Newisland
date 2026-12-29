import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareTerrain,takeTerrain} from '../src/terrain-start.js';
import {terrainBuffers} from '../src/terrain-shape.js';
import {ranges,mainMapIslands,dailyIslands,overseasIslands} from '../src/islands.js';

test('worker transfers exactly the same vertex, colour, normal, UV, group and index data for every surface', async t=>{
  const scope=globalThis;
  const previous=Object.getOwnPropertyDescriptor(scope,'self');
  t.after(()=>previous?Object.defineProperty(scope,'self',previous):delete scope.self);
  const sites=[...ranges,...overseasIslands,...dailyIslands,...mainMapIslands];
  let seen=0;
  scope.self={postMessage(data,transfer){
    const {i,mesh}=structuredClone(data,{transfer});
    assert.equal(i,seen++);
    assert.equal(data.mesh.position.byteLength,0);
    assert.deepEqual(mesh,terrainBuffers(sites[i]));
  }};
  await import('../src/terrain-worker.js');
  scope.self.onmessage({data:structuredClone(sites)});
  assert.equal(seen,sites.length);
});

test('a blocked or interrupted thread leaves uncached sites on the local path',async t=>{
  const original=Object.getOwnPropertyDescriptors(globalThis);
  for(const name of ['Worker','navigator'])t.after(()=>{
    if(original[name])Object.defineProperty(globalThis,name,original[name]);
    else delete globalThis[name];
  });
  Object.defineProperty(globalThis,'navigator',{value:{hardwareConcurrency:4},configurable:true});
  globalThis.Worker=class {constructor(){throw new Error('blocked')}};
  await prepareTerrain().settle();
  assert.equal(takeTerrain(ranges[0]),undefined);
  let terminated=0;
  globalThis.Worker=class {
    postMessage(sites){
      this.onmessage({data:{i:0,mesh:terrainBuffers(sites[0])}});
      this.onmessageerror();
    }
    terminate(){terminated++}
  };
  await prepareTerrain().settle();
  assert.equal(terminated,1);
  assert.deepEqual(takeTerrain(ranges[0]),terrainBuffers(ranges[0]));
  assert.equal(takeTerrain(ranges[0]),undefined);
  assert.equal(takeTerrain(ranges[1]),undefined);
  navigator.connection={saveData:true};
  assert.equal(prepareTerrain(),undefined);
});

test('stored surfaces retain every geometry channel and reject a truncated record',async()=>{
  const {validSurface}=await import('../src/terrain-snapshot.js');
  for(const site of [...ranges,...overseasIslands,...dailyIslands,...mainMapIslands]){
    const mesh=terrainBuffers(site);
    assert.equal(validSurface(mesh),true,site.id??site.profile);
    assert.equal(validSurface({...mesh,uv:mesh.uv.subarray(2)}),false);
    assert.equal(validSurface({...mesh,index:null}),false);
  }
  assert.equal(Boolean(validSurface(undefined)),false);
});

test('a locally completed island also supplies the exact GPU buffers to the revisit cache',async()=>{
  const {makeTerrain,renderedSurface}=await import('../src/terrain.js');
  const island={...ranges[0]};
  assert.equal(renderedSurface(island),undefined);
  const ground=makeTerrain(island).children[0].geometry;
  const record=renderedSurface(island);
  assert.equal(record.position,ground.attributes.position.array);
  assert.equal(record.index,ground.index.array);
  assert.deepEqual(record,terrainBuffers(island));
});

test('a warm worker transfers the full snapshot without rebuilding and rejects a stale shape',async t=>{
  const original=Object.getOwnPropertyDescriptors(globalThis);
  for(const name of ['self','indexedDB'])t.after(()=>{
    if(original[name])Object.defineProperty(globalThis,name,original[name]);
    else delete globalThis[name];
  });
  const site=mainMapIslands[0];
  const saved=terrainBuffers(site);
  const replies=[];
  globalThis.self={postMessage(record,transfer){replies.push(structuredClone(record,{transfer}));}};
  let version;
  function success(result){
    const request={result};
    queueMicrotask(()=>request.onsuccess());
    return request;
  }
  globalThis.indexedDB={open(){
    return success({close(){},transaction(){
      return {objectStore:()=>({get(key){
        version=key;
        return success(key==='current'?structuredClone({meshes:[saved],fields:new Map([['shade',{pixels:Uint8Array.of(3,9)}]])}):undefined);
      }})};
    }});
  }};
  await import('../src/terrain-worker.js?warm');
  for(const key of ['current','stale']){
    self.onmessage({data:{sites:[site],key}});
    await new Promise(resolve=>setImmediate(resolve));
    const result=replies.shift();
    assert.equal(version,key);
    assert.equal(result.cached,key==='current');
    if(result.cached)assert.deepEqual(result.fields.get('shade').pixels,Uint8Array.of(3,9));
    assert.deepEqual(result.mesh,saved);
  }
});
