import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {categories,furnishings,furnishingById,palettes} from '../src/furnishings.js';
import {furnitureModel,disposeFurniture,setFurnitureState} from '../src/furniture-models.js';

test('each furniture category has distinct bilingual labels and stable IDs, with 12 usable palettes',()=>{
  const expected={bed:16,seat:25,table:20,storage:25,lamp:25,appliance:25,plant:30,wall:35,object:50,hobby:35,pet:20};
  assert.equal(new Set(palettes.map(p=>p.id)).size,12);
  for(const palette of palettes){
    for(const key of ['wall','floor','curtain','wood','accent'])assert.match(palette[key],/^#[0-9a-f]{6}$/);
  }
  for(const [category,count] of Object.entries(expected)){
    assert.ok(categories[category].name&&categories[category].en);
    const items=furnishings.filter(f=>f.category===category);
    assert.equal(items.length,count);
    for(const [i,f] of items.entries()){
      assert.equal(f.id,category+(i+1));
      assert.equal(furnishingById.get(f.id),f);
      assert.ok(f.w>0&&f.h>0&&f.d>0);
      assert.ok(f.seat>=0&&f.seat<=f.h&&f.surface>=0&&f.surface<=f.h);
      assert.match(f.name,/\p{Script=Han}/u);
      assert.match(f.en,/^[A-Za-z]/);
    }
  }
  for(const k of ['id','name','en'])assert.equal(new Set(furnishings.map(f=>f[k])).size,306);
});

test('306 different silhouettes and fittings fit their advertised bounds in both states with one mesh per item',()=>{
  const shapes=new Set();
  let total=0;
  for(const f of furnishings){
    const g=furnitureModel(f,palettes[0]);
    assert.equal(g.children.length,1);
    const mesh=g.children[0];
    let disposedGeometry=0,disposedMaterial=0;
    mesh.material.addEventListener('dispose',()=>disposedMaterial++);
    const before=mesh.geometry;
    const differs=(a,b)=>a.length!==b.length||a.some((v,i)=>v!==b[i]);
    for(const active of [false,true]){
      setFurnitureState(g,active);
      const geo=mesh.geometry;
      geo.addEventListener('dispose',()=>disposedGeometry++);
      setFurnitureState(g,active);
      assert.equal(mesh.geometry,geo);
      const {min,max}=geo.boundingBox;
      for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite),f.id);
      assert.ok(Math.abs(min.y)<.00001&&max.y>0&&max.y<=f.h+.00001,f.id);
      if(f.surface)assert.ok(Math.abs(max.y-f.surface)<.00001,f.id);
      assert.ok(Math.max(max.x,-min.x)<=f.w*.5+.00001,f.id);
      assert.ok(Math.max(max.z,-min.z)<=f.d*.5+.00001,f.id);
      const tris=geo.index.count/3;
      assert.ok(tris>0&&tris<=5400,f.id);
      if(!active){
        total+=tris;
        const shape=Buffer.from(geo.attributes.position.array.buffer).toString('base64');
        assert.ok(!shapes.has(shape),f.id+' repeated a shape');
        shapes.add(shape);
      }else if(['sleep','fridge','light','plant','change','aquarium','curtain','tv'].includes(f.action)){
        assert.ok(mesh.material.emissive.getHex()||differs(before.attributes.color.array,geo.attributes.color.array)||
          differs(before.attributes.position.array,geo.attributes.position.array),f.id);
      }
    }
    disposeFurniture(g);disposeFurniture(g);
    assert.equal(disposedGeometry,2);
    assert.equal(disposedMaterial,1);
    assert.equal(g.children.length,0);
  }
  assert.ok(total/furnishings.length<900);
});

test('transparent editor-only WebP sheet provides an unfragmented 128px square per item',async()=>{
  const image=await readFile(new URL('../public/art/furniture-cards.webp',import.meta.url));
  assert.equal(image.toString('ascii',8,16),'WEBPVP8X');
  assert.ok(image[20]&16);
  assert.equal(image.readUIntLE(24,3)+1,18*128);
  assert.equal(image.readUIntLE(27,3)+1,Math.ceil(furnishings.length/18)*128);
  assert.ok(image.byteLength<600000);
});
