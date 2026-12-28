import test from 'node:test';
import assert from 'node:assert/strict';
import {mapGestures} from '../src/map-gestures.js';
const point=(pointerId,clientX,pointerType='touch',button=0)=>({pointerId,clientX,clientY:90,pointerType,button});
test('single pointer jitter still taps, dragging back to the start does not',()=>{
  let drags=0;
  const g=mapGestures(()=>drags++,assert.fail);
  for(const type of ['touch','mouse','pen']){
    const down=point(5,10,type);
    g.down(down);g.move(point(5,15,type));assert.ok(g.up(down));
    g.down(down);g.move(point(5,23,type));g.move(down);assert.ok(!g.up(down));
    g.down({...down,button:2});assert.ok(!g.up(down));
  }
  assert.equal(drags,3);
});
test('slow pinch and lift in either order never pick a resident',()=>{
  for(const first of [1,2]){
    let zooms=0;
    const g=mapGestures(assert.fail,()=>zooms++);
    g.down(point(1,10));g.down(point(2,80));
    for(let i=0;i<10;i++)g.move(point(2,80-i*.2));
    assert.equal(zooms,1);
    assert.ok(!g.up(point(first,10)));
    g.cancel(point(first,10));
    assert.ok(!g.up(point(3-first,10)));
    g.down(point(1,10));assert.ok(g.up(point(1,11)));
  }
});
test('capture loss, context menus and app switching clear selection without swallowing the next tap',()=>{
  const g=mapGestures(assert.fail,assert.fail),p=point(3,12);
  for(const fn of [g.ignoreTap,g.reset,g.cancel]){
    g.down(p);fn(p);assert.ok(!g.up(p));
    g.down(p);assert.ok(g.up(p));
  }
});
