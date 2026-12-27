import test from 'node:test';
import assert from 'node:assert/strict';
import { regularIslands } from '../src/islands.js';
import { urbanPlots } from '../src/city-beautification.js';
import { courtyardArt } from '../src/courtyard-art.js';

test('each public courtyard has distinct 3D details within its reserved plot',()=>{
  const signatures=new Set();
  for(const island of regularIslands){
    const {kind,size:[width,depth]}=urbanPlots[island.id][0];
    const shapes=[];
    function part(shape,u,y,v,w,h,d){
      assert.ok([u,y,v,w,h,d].every(Number.isFinite),kind);
      assert.ok(Math.abs(u)+w/2<=.50 && Math.abs(v)+d/2<=.50,kind+' '+[shape,u,y,v]);
      assert.ok(Math.min(w,h,d)>0,kind);
      shapes.push(shape);
    }
    courtyardArt(kind,{width,depth,part,box:(...args)=>part('box',...args),column:(u,h,v)=>part('column',u,h/2,v,.046,h,.070)});
    assert.ok(shapes.length>10,kind);
    signatures.add(shapes.join(' '));
  }
  assert.equal(signatures.size,regularIslands.length);
});
