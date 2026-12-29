import test from 'node:test';
import assert from 'node:assert/strict';
import {fishShape} from '../src/fish-shapes.js';

test('taxon-specific illustrations take precedence over an order-level body plan',()=>{
  const kind=(...args)=>fishShape(...args)?.match(/data-shape="(\w+)"/)[1];
  assert.equal(kind('Syngnathidae',null,'Hippocampus'),'horse');
  assert.equal(kind('Syngnathidae',null,'Syngnathus'),'pipe');
  assert.equal(kind('Scorpaenidae',null,'Pterois'),'lion');
  assert.equal(kind('Muraenidae','Anguilliformes'),'eel');
  assert.equal(kind('Sphyrnidae','Carcharhiniformes'),'hammer');
  assert.equal(kind('Dasyatidae'),'ray');
  assert.equal(kind(null,'Pleuronectiformes'),'flat');
  assert.equal(fishShape('__proto__','constructor',null),null);
});

test('transparent body plans are self-contained and their paint IDs can coexist',()=>{
  const ids=new Set();
  for(const name of 'Scorpaenidae Anguillidae Labridae Exocoetidae Tetraodontidae Pleuronectidae Gobiidae Istiophoridae Chaetodontidae Scombridae Engraulidae Bagridae Stomiidae Ostraciidae Triglidae Bagridae'.split(' ')){
    const svg=fishShape(name);
    assert.match(svg,/viewBox="0 0 560 180"/);
    assert.doesNotMatch(svg,/undefined|NaN|<script|<image|href=|<foreignObject/i);
    const local=new Set(Array.from(svg.matchAll(/id="([^"]+)"/g),m=>m[1]));
    for(const id of local){assert.ok(!ids.has(id));ids.add(id);}
    for(const m of svg.matchAll(/url\(#([^)]+)\)/g))assert.ok(local.has(m[1]));
  }
});
